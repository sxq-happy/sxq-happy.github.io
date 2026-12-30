/**
 * TKDG-1T2-29(硬座) 电路物理与逻辑实时求解引擎
 * 包含:
 * 1. DC600V 主供电 / 互锁 / 蓄电池欠压保护 / 绝缘监测
 * 2. AC380V/220V 三相四线复数 KCL 中性点漂移求解器
 * 3. 三相电机缺相电流放大与热继电器过载跳闸模型
 * 4. PLC1 自动制冷/制暖阶梯控制 (动差值 1.5℃) 与 SA2 应急硬接线控制
 * 5. 全节点电位表 (供虚拟万用表测量) 与结构化故障诊断报告
 */
(function (root) {
  'use strict';

  var TKDG = (root.TKDG = root.TKDG || {});
  var data = TKDG.data || (typeof require === 'function' ? require('./schematic-data.js') : null);

  // 复数运算工具
  function c(re, im) { return { re: re, im: im || 0 }; }
  function cAdd(a, b) { return { re: a.re + b.re, im: a.im + b.im }; }
  function cSub(a, b) { return { re: a.re - b.re, im: a.im - b.im }; }
  function cMul(a, b) { return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re }; }
  function cDiv(a, b) {
    var d = b.re * b.re + b.im * b.im;
    if (d < 1e-18) return { re: 0, im: 0 };
    return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d };
  }
  function cAbs(a) { return Math.sqrt(a.re * a.re + a.im * a.im); }
  function cAng(a) { return (Math.atan2(a.im, a.re) * 180) / Math.PI; }

  // R407C/R22 近似饱和表压 (MPa, Clausius-Clapeyron 拟合)
  function satPressureMPa(tempC) {
    var pAbs = Math.exp(8.3935 - 2482 / (tempC + 273.15));
    return Math.max(0.02, Number((pAbs - 0.1013).toFixed(2)));
  }

  function createDefaultState() {
    var breakers = {};
    Object.keys(data.BREAKERS).forEach(function (k) {
      var b = data.BREAKERS[k];
      breakers[k] = { closed: b.closed, tripped: false };
    });
    return {
      controls: {
        sa1: 'auto',          // auto | stop1 | test1 | stop2 | test2
        sa2: 'auto',          // test_heat | stop | auto | test_cool
        sa3: 'line1',         // line1 | line2
        sa4: 'full',          // off | half | full
        sb1: false,           // 绝缘测试按钮
        sb2: false,           // 供电请求按钮
        sb3: false,           // 紧急断电按钮
        sb5: false,           // 制动故障声光试验按钮
        vLine1: 600,          // I路DC600V
        vLine2: 600,          // II路DC600V
        carNo: 1,             // 车厢号 (1~18: 奇数自动选I路, 偶数自动选II路)
        carCode: '351415',    // 车号
        battVoltage: 110,     // 蓄电池电压
        indoorTemp: 28,       // 车内温度 ℃
        setTemp: 24,          // 设定温度 ℃
        ambientTemp: 32,      // 车外环境温度 ℃ (-30 ~ 50℃, 双空调顶冷凝器室外散热条件)
        supplyAllow198: true, // 干线198供电允许信号
        // AC380V/220V 隔离变二次侧各相单相负载总功率 (W)，用于演示断零电压漂移
        loadU: 1800,          // U相 (排风机PFJ + 伴热1/2 U相单相负载)
        loadV: 600,           // V相 (伴热1/2 V相单相负载)
        loadW: 1100,          // W相 (伴热1/2 W相单相负载)
        pfjEnabled: true      // 排风机PFJ开关
      },
      breakers: breakers,
      faults: {} // wireId -> { type: 'open'|'high_r'|'ground'|'short', resistance?: number }
    };
  }

  function getFault(state, wireId) {
    var f = state.faults[wireId];
    return f && f.type && f.type !== 'normal' ? f : null;
  }

  function isOpen(state, wireId) {
    var f = getFault(state, wireId);
    return f && f.type === 'open';
  }

  function isGround(state, wireId) {
    var f = getFault(state, wireId);
    return f && f.type === 'ground';
  }

  function isShort(state, wireId) {
    var f = getFault(state, wireId);
    return f && f.type === 'short';
  }

  function getResistance(state, wireId, baseR) {
    var f = getFault(state, wireId);
    if (!f) return baseR;
    if (f.type === 'open') return Infinity;
    if (f.type === 'high_r') return baseR + (typeof f.resistance === 'number' ? f.resistance : 100);
    return baseR;
  }

  function isBreakerOn(state, id) {
    var b = state.breakers[id];
    return !!(b && b.closed && !b.tripped);
  }

  function findSA(list, id) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return list[0];
  }

  function evalContact(state, id, isNC, activeCmd, isMain) {
    var f = getFault(state, id);
    if (!f) {
      return { mode: 'normal', closed: isNC ? !activeCmd : !!activeCmd, r: 0.1, highR: false, welded: false, opened: false };
    }
    if (f.type === 'open') {
      return { mode: 'open', closed: false, r: Infinity, highR: false, welded: false, opened: true };
    }
    if (f.type === 'high_r') {
      var r = typeof f.resistance === 'number' ? f.resistance : 100;
      var dropped = isMain ? (r >= 50) : (r > 150);
      return { mode: 'high_r', closed: dropped ? false : (isNC ? !activeCmd : !!activeCmd), r: r, highR: true, welded: false, opened: dropped };
    }
    if (f.type === 'short') {
      return { mode: 'short', closed: true, r: 0.05, highR: false, welded: true, opened: false };
    }
    if (f.type === 'overheat' || f.type === 'overcurrent' || f.type === 'unbalance' || f.type === 'phase_loss') {
      return { mode: f.type, closed: false, r: Infinity, highR: false, welded: false, opened: true, thermalTrip: f.type };
    }
    return { mode: f.type, closed: false, r: Infinity, highR: false, welded: false, opened: true };
  }

  function faultModeText(mode, r) {
    if (!mode || mode === 'normal') return '正常';
    if (mode === 'open') return '断路/甩线';
    if (mode === 'high_r') return '虚接(' + (r || 100) + 'Ω)';
    if (mode === 'short') return '短路/粘连';
    if (mode === 'ground') return '接地/漏电';
    if (mode === 'overheat') return '过热保护(>125℃)';
    if (mode === 'overcurrent') return '过流过载保护';
    if (mode === 'unbalance') return '三相电流不平衡保护';
    if (mode === 'phase_loss') return '缺相保护';
    if (mode === 'undercharge') return '制冷剂加少';
    if (mode === 'overcharge') return '制冷剂加多';
    if (mode === 'half_clog') return '半堵塞';
    if (mode === 'dust_light') return '轻微灰尘';
    if (mode === 'dust_mid') return '中度灰尘';
    if (mode === 'dust_heavy') return '重度灰尘全堵';
    return mode;
  }

  function evalSensor(state, id) {
    var f = getFault(state, id);
    if (!f) return null;
    return { mode: f.type, r: typeof f.resistance === 'number' ? f.resistance : 100 };
  }

  /**
   * 核心仿真求解函数 (纯函数，不修改输入state，除了将短路的断路器标记在结果trippedList中)
   */
  function solve(state) {
    var ctrl = state.controls;
    var sa1 = findSA(data.SA1_POSITIONS, ctrl.sa1);
    var sa2 = findSA(data.SA2_POSITIONS, ctrl.sa2);
    var sa3 = findSA(data.SA3_POSITIONS, ctrl.sa3 || 'line1');
    var sa4 = findSA(data.SA4_POSITIONS, ctrl.sa4);

    var alarms = [];
    var events = [];
    var affected = [];
    var trippedNow = [];
    var wireStatus = {}; // wireId -> { energized, state, voltageLabel, currentA, danger, reason }
    var testPoints = {}; // nodeId -> { label, mode: 'DC'|'AC', val, re, im, ref: 'PE' }

    function addAlarm(level, title, detail, zone, advice) {
      alarms.push({ level: level, title: title, detail: detail, zone: zone || '', advice: advice || '' });
    }
    function addAffected(id, name, stateText, severity) {
      affected.push({ id: id, name: name, state: stateText, severity: severity || 'warn' });
    }

    // 0. 短路检测 → 自动跳闸上游断路器/熔断器
    var effTripped = {};
    Object.keys(state.breakers).forEach(function (bk) {
      effTripped[bk] = !!state.breakers[bk].tripped;
    });
    data.WIRES.forEach(function (w) {
      if (w.contactMode || w.type === 'sensor_fault' || w.type === 'hvac_mech' || w.faultProfile) return; // 触点粘连、传感器误报及多模式器件故障不触发 Q19 短路跳闸
      if (isShort(state, w.id)) {
        var up = w.upstream || 'Q19';
        if (effTripped.hasOwnProperty(up)) {
          effTripped[up] = true;
          trippedNow.push(up);
          addAlarm(
            'danger',
            '短路跳闸：' + up + ' 动作断开',
            '导线 ' + w.label + '（' + w.name + '）发生短路故障，触发上游保护 ' + up + ' 瞬时跳闸切断回路。',
            w.zone,
            '先断电用万用表欧姆档排查 ' + w.label + ' 对零线/地线绝缘，排除短路点后再复位 ' + up + '。'
          );
          addAffected(up, data.BREAKERS[up].name, '短路跳闸', 'danger');
        }
      }
    });

    // 0.1 熔断器故障同步至 effectiveBreakers，使 CAD 熔断器框与分类按钮同步变红
    [
      ['FU1_FUSE', 'FU1'], ['FU2_FUSE', 'FU2'], ['FU11_FUSE', 'FU11'],
      ['FU12_FUSE', 'FU12'], ['FU13_FUSE', 'FU13'], ['FU14_FUSE', 'FU14'],
      ['FU15_FUSE', 'FU15'], ['FU16_FUSE', 'FU16'], ['FU18_FUSE', 'FU18'],
      ['FU24_FUSE', 'FU24'], ['FU25_FUSE', 'FU25']
    ].forEach(function (pair) {
      if (isOpen(state, pair[0]) && effTripped.hasOwnProperty(pair[1])) {
        effTripped[pair[1]] = true;
      }
    });

    function brOn(id) {
      var b = state.breakers[id];
      return !!(b && b.closed && !effTripped[id]);
    }

    // ==================== 1. DC110V 蓄电池与控制电源初步求解 ====================
    var battV = ctrl.battVoltage;
    var q30On = brOn('Q30');
    var q20On = brOn('Q20');
    var q44On = brOn('Q44');
    var q19On = brOn('Q19');
    var q4On = brOn('Q4');
    var q18On = brOn('Q18');
    var fu16On = brOn('FU16');

    var bus110PosOk = (q30On || q44On) && !isOpen(state, '+110');
    var bus110NegOk = q20On && !isOpen(state, '-110');
    var bus110Alive = bus110PosOk && bus110NegOk;

    var bkQ19Trip = isOpen(state, 'BK_Q19_TRIP');
    var underVoltCutoff = battV < 92; // 图纸: DC90~92V断开, DC96~98V闭合
    var bus142Ok = q30On && bus110NegOk && !isOpen(state, '+110') && !isOpen(state, '+142');
    var battMainOk = bus142Ok && !underVoltCutoff;
    var q44BypassOk = !!(q44On && bus110NegOk && !isOpen(state, '+110')); // 原图1E: 应急旁路 Q44(常分) -> 顶母排越过Q30/KM4 -> +121 & +113
    var emerg110Ok = q44BypassOk;
    var km4Main = evalContact(state, 'KM4_MAIN', false, battMainOk, true);
    var load121Ok = !!((km4Main.closed || q44BypassOk) && !isOpen(state, '+121')); // 原图: Q30→+142→KM4→+121 或 Q44应急旁路直供+121!
    var main113Ok = !!((km4Main.closed || q44BypassOk || (q20On && q30On && !isOpen(state, '+110') && !underVoltCutoff)) && !isOpen(state, '+113'));
    var ctrl111PosOk = main113Ok && q19On && !bkQ19Trip && !isOpen(state, '+111');
    var ctrl111NegOk = bus110NegOk && !isOpen(state, '-111');
    var ctrl111Alive = ctrl111PosOk && ctrl111NegOk;

    if (km4Main.mode === 'open') {
      addAlarm('danger', 'KM4 欠压保护接触器主触头断开', 'KM4主触头断路/甩线，正常路径 +142→+121 中断；可闭合 Q44(40A) 应急供电旁路恢复 +121。', '2E', '排查 KM4 主触头通断或闭合 Q44 应急供电。');
      addAffected('KM4', '欠压保护接触器', '主触头断路', 'danger');
    } else if (km4Main.highR) {
      addAlarm(km4Main.opened ? 'danger' : 'warn', 'KM4 主触头虚接 (' + km4Main.r + 'Ω)', 'KM4主触头接触电阻过大导致 +121 压降/发热' + (km4Main.opened ? '并失电！' : '。'), '2E', '打磨或更换 KM4 主触头。');
      addAffected('KM4', '欠压保护接触器', '主触头虚接' + km4Main.r + 'Ω', km4Main.opened ? 'danger' : 'warn');
    } else if (km4Main.welded && !battMainOk) {
      addAlarm('danger', '危险：KM4 主触头短路/粘连！', '蓄电池欠压(<92V)或 Q30 断开时 KM4 主触头仍粘连闭合，失去欠压保护！', '2E', '更换粘连的 KM4 接触器。');
      addAffected('KM4', '欠压保护接触器', '主触头粘连', 'danger');
    }

    if (bkQ19Trip) {
      effTripped.Q19 = true;
      addAlarm('danger', 'Q19 脱扣机构故障 / 误脱扣', '无短路故障但 Q19(16A) 无法保持合闸，导致全柜 DC110V 控制正线 +111 失电。', '2E', '断开后测量 +111 对 -111 确认无短路，更换故障脱扣机构的 Q19 空开。');
      addAffected('Q19', '控制电源总开关', '误脱扣', 'danger');
    }

    if (isOpen(state, '-110')) {
      addAlarm('danger', 'DC110V 总负母线 -110 断开', '蓄电池及充电机负母线开路，全车DC110V控制、照明、应急供电全部丧失。', '1E', '用万用表测量蓄电池L+对-110与车体地电压，紧固Q20及负母线排端子。');
      addAffected('-110', 'DC110V负母线', '失电/开路', 'danger');
    }
    if (isOpen(state, '-111')) {
      addAlarm('danger', 'DC110V 控制总负线 -111 甩断', '控制回路失去公共回流负极：KM1/KM2/KM3失电释放，DC600V主电切断，DY1失电导致PLC与触摸屏离线，HL1~HL6全灭。', '2E', '在Q20下口至控制负排之间测通断，或以L+为参考逐点测KM1/KM2线圈A2端电位（会抬升至+110V）。');
      addAffected('KM1/KM2', '主供电接触器', '失电释放', 'danger');
      addAffected('DY1', 'PLC电源模块', '失电停机', 'danger');
      addAffected('HL1~HL6', '柜面指示灯', '全部熄灭', 'danger');
    }

    // 供电请求与允许 KM3 / 采样熔断器与隔离二极管
    var fu10Open = isOpen(state, 'FU10_FUSE');
    var fu41Open = isOpen(state, 'FU41_FUSE');
    var fu9Open = isOpen(state, 'FU9_FUSE');
    var r1Open = isOpen(state, 'R1_RES');
    var vd1Open = isOpen(state, 'VD1_DIODE');
    var vd3Open = isOpen(state, 'VD3_DIODE');
    var req41Ok = main113Ok && q18On && !isOpen(state, '+141') && !vd1Open;
    if (fu10Open) {
      addAlarm('warn', '熔断器 FU10 (1A) 熔断', '蓄电池电压采样保险 FU10 断开，JK5 失电，PLC1 A5 异常！', '2E', '检查并更换 FU10(1A) 保险。');
      addAffected('FU10', 'FU10(1A)熔断', 'JK5采样失电', 'warn');
    }
    if (fu41Open) {
      addAlarm('warn', '熔断器 FU41 (1A) 熔断', 'DC110V 正对地采样保险 FU41 断开，JK14 失电，PLC2 A83 异常！', '2E', '检查并更换 FU41(1A) 保险。');
      addAffected('FU41', 'FU41(1A)熔断', 'JK14采样失电', 'warn');
    }
    if (fu9Open) {
      addAlarm('warn', '熔断器 FU9 (1A) 熔断', 'DC110V 母线电压采样保险 FU9 断开，JK4 失电，PLC2 A82 异常！', '2E', '检查并更换 FU9(1A) 保险。');
      addAffected('FU9', 'FU9(1A)熔断', 'JK4采样失电', 'warn');
    }
    if (r1Open) {
      addAlarm('warn', '自检电阻 R1 开路', 'DC600V 绝缘自检限流电阻 R1 开路，按 SB1 无法产生自检漏电流报警！', '3A', '断电测 R1 通断并更换。');
      addAffected('R1', '自检电阻R1', '开路(SB1无效)', 'warn');
    }
    if (vd1Open) {
      addAlarm('warn', '隔离二极管 VD1 开路', 'VD1 开路阻断 +141 供电请求通路，SB2 及干线41无请求信号！', '4A', '万用表二极管档测 VD1 并更换。');
      addAffected('VD1', '二极管VD1', '开路(供电请求中断)', 'warn');
    }
    if (vd3Open) {
      addAlarm('warn', '隔离二极管 VD3 开路', 'VD3 开路阻断列车侧灯电源通路，Q12(+117A)无电！', '7E', '万用表二极管档测 VD3 并更换。');
      addAffected('VD3', '二极管VD3', '开路(侧灯无电)', 'warn');
    }
    if (ctrl.sb2 && req41Ok) {
      events.push('SB2 供电请求已按下 (+141→干线41)');
      addAlarm('info', 'SB2 供电请求已按下', '供电请求信号已通过 Q18/VD1 送出至干线41。', '4A', '松开 SB2 恢复待机。');
    }
    var vd0Open = isOpen(state, 'VD0_DIODE');
    var km3CoilOk = ctrl111NegOk && ctrl.supplyAllow198 && !isOpen(state, '198A') && !vd0Open;
    var km3Main = evalContact(state, 'KM3_MAIN', false, km3CoilOk, true);
    var km3Energized = km3Main.closed;
    if (km3Main.mode !== 'normal') {
      var km3Msg = km3Main.mode === 'open' ? '断路/甩线' : (km3Main.mode === 'high_r' ? '虚接(' + km3Main.r + 'Ω)' : '短路/粘连');
      addAlarm(km3Main.mode === 'high_r' && !km3Main.opened ? 'warn' : 'danger', 'KM3 主触头故障：' + km3Msg, '供电允许接触器 KM3 主触头异常 (' + km3Msg + ')。', '2E', '断电检查 KM3 主触头接触与粘连情况。');
      addAffected('KM3', '供电允许接触器', '主触头' + km3Msg, 'danger');
    }
    if (isOpen(state, '198A')) {
      addAlarm('warn', '供电允许线 198A 断开', '列车干线198供电允许信号无法送达 KM3 线圈，KM3 释放，供电允许互锁条件丢失。', '4A', '测 KM3 线圈 A1(198A) 对 -111 应为 DC110V，若为 0V 检查 39芯连接器及 VD0 二极管。');
      addAffected('KM3', '供电允许继电器', '失电释放', 'warn');
    }
    if (vd0Open) {
      addAlarm('warn', '隔离二极管 VD0 开路', '外部干线 198 信号正常，但 VD0 开路阻断 198A 通路，KM3 不吸合。', '4A', '万用表电压档测 VD0 前后压差约 110V，断电二极管档测正反向均为 OL。');
      addAffected('VD0', '供电允许二极管', '开路故障', 'warn');
    }

    // DY1 电源模块 (+24V / -24V / ±12V) 与 PLC1/PLC2
    var fu16FuseOpen = isOpen(state, 'FU16_FUSE');
    var dy1InputOk = ctrl111Alive && fu16On && !fu16FuseOpen && !isOpen(state, '+114');
    if (fu16FuseOpen) {
      addAlarm('danger', 'DY1 电源熔断器 FU16(5A) 熔断', 'DY1失去DC110V输入，DC24V与±12V全部丢失，PLC离线！', '5B', '更换 FU16(5A) 熔芯。');
      addAffected('FU16', 'DY1电源保险', '熔断(PLC离线)', 'danger');
    }
    var plc24PosOk = dy1InputOk && !isOpen(state, '+24V');
    var plc24NegOk = dy1InputOk && !isOpen(state, '-24V');
    var plcAlive = plc24PosOk && plc24NegOk;
    var agndOk = dy1InputOk && !isOpen(state, 'AGND');
    var sensor12PosOk = dy1InputOk && !isOpen(state, '+12V');
    var sensor12NegOk = dy1InputOk && !isOpen(state, '-12V');
    var sensor12Ok = sensor12PosOk && sensor12NegOk && agndOk;

    if (isOpen(state, '-24V') || isOpen(state, '+24V')) {
      var bad24 = isOpen(state, '-24V') ? '-24V' : '+24V';
      addAlarm('danger', 'PLC电源线 ' + bad24 + ' 断开', 'PLC1、PLC2及触摸屏失电黑屏，自动供电与自动空调逻辑全部失效。可将 SA2 切至“试验冷/试验暖”应急控制。', '5B', '测量 DY1 输出端子 +24V 与 -24V 间电压应为 24V，再沿线测量 PLC 电源端子排。');
      addAffected('PLC1/PLC2', '可编程控制器', '离线黑屏', 'danger');
      addAffected('HMI', '触摸屏 SPT/XTOP', '黑屏无显示', 'danger');
    }
    if (isOpen(state, '+12V') || isOpen(state, '-12V')) {
      var bad12 = isOpen(state, '+12V') ? '+12V' : '-12V';
      addAlarm('warn', '传感器电源线 ' + bad12 + ' 断开', 'DY1 ±12V 传感器电源失电，霍尔电压/电流/绝缘传感器与 TLMK 调理模块无法工作，PLC 模拟量采样失真归零。', '2E', '测量 DY1 输出端子 +12V / -12V 对 AGND 应分别为 +12V 与 -12V。');
      addAffected('JK1~JK14', '霍尔传感器组', '±12V失电', 'warn');
      addAffected('TLMK', '调理模块', '±12V失电', 'warn');
    }
    if (isOpen(state, 'AGND')) {
      addAlarm('warn', '模拟量地线 AGND 断开', 'JK1~JK14 霍尔传感器失去参考地，PLC2 采集的电压、电流、对地绝缘数值出现漂移或归零。', '7C', '紧固 DY1 与 PLC2 模拟量模块的 AGND 公共端。');
      addAffected('JK1~JK14', '霍尔传感器组', '采样失真', 'warn');
    }

    // ==================== 2. DC600V 主供电与 KA10/KA20/KM1/KM2 + 传感器故障 ====================
    var jk1F = evalSensor(state, 'JK1_FAULT');
    var jk2F = evalSensor(state, 'JK2_FAULT');
    var jk11F = evalSensor(state, 'JK11_FAULT');
    var jk12F = evalSensor(state, 'JK12_FAULT');
    var jk8F = evalSensor(state, 'JK8_FAULT');
    var jk3F = evalSensor(state, 'JK3_FAULT');
    var jk6F = evalSensor(state, 'JK6_FAULT');
    var jk7F = evalSensor(state, 'JK7_FAULT');
    var jk9F = evalSensor(state, 'JK9_FAULT');
    var jk10F = evalSensor(state, 'JK10_FAULT');
    var jk4F = evalSensor(state, 'JK4_FAULT');
    var jk5F = evalSensor(state, 'JK5_FAULT');
    var jk13F = evalSensor(state, 'JK13_FAULT');
    var jk14F = evalSensor(state, 'JK14_FAULT');
    var tlmkF = evalSensor(state, 'TLMK_FAULT');

    function sensorLabel(sf) {
      if (!sf) return '正常';
      if (sf.mode === 'open') return '本体损坏/信号断线';
      if (sf.mode === 'high_r') return '接线虚接(' + sf.r + 'Ω)';
      if (sf.mode === 'ground') return '±12V/AGND电源不接';
      if (sf.mode === 'short') return '输出短路/满量程误报';
      return '异常';
    }

    var l1InOk = ctrl.vLine1 > 480 && !isOpen(state, '+601') && !isOpen(state, '-601');
    var l2InOk = ctrl.vLine2 > 480 && !isOpen(state, '+602') && !isOpen(state, '-602');
    var bkQ1Neg = isOpen(state, 'BK_Q1_NEG');
    var l1PreOk = l1InOk && brOn('Q1') && !isOpen(state, '+611') && !isOpen(state, '-611') && !bkQ1Neg;
    var l2PreOk = l2InOk && brOn('Q2') && !isOpen(state, '+621') && !isOpen(state, '-621');
    var fu5Open = isOpen(state, 'FU5_FUSE');
    var fu7Open = isOpen(state, 'FU7_FUSE');
    var fu35Open = isOpen(state, 'FU35_FUSE');
    var fu37Open = isOpen(state, 'FU37_FUSE');
    var fu6Open = isOpen(state, 'FU6_FUSE');
    var fu8Open = isOpen(state, 'FU8_FUSE');
    var fu36Open = isOpen(state, 'FU36_FUSE');
    var fu38Open = isOpen(state, 'FU38_FUSE');
    var jk1Bad = !!(jk1F && (jk1F.mode !== 'high_r' || jk1F.r > 120));
    var jk2Bad = !!(jk2F && (jk2F.mode !== 'high_r' || jk2F.r > 120));
    var jk11SenseBad = !!(jk11F || fu35Open || fu37Open);
    var jk12SenseBad = !!(jk12F || fu36Open || fu38Open);
    var l1SenseOk = l1PreOk && !fu5Open && !fu7Open && !jk1Bad;
    var l2SenseOk = l2PreOk && !fu6Open && !fu8Open && !jk2Bad;

    if (jk1F) {
      addAlarm(jk1F.mode === 'high_r' && !jk1Bad ? 'warn' : 'danger', 'JK1 电压传感器故障：' + sensorLabel(jk1F), 'I路电压采集通道 A1 异常 (' + sensorLabel(jk1F) + ')' + (jk1Bad ? '，自动模式下误判I路失压切向II路并点亮 HL1 红灯！' : '，读数波动失真。'), '2A', '测量 JK1 ±12V 供电与 A1 信号线通断，必要时更换 JK1。');
      addAffected('JK1', 'I路电压传感器', sensorLabel(jk1F), jk1Bad ? 'danger' : 'warn');
    }
    if (jk2F) {
      addAlarm(jk2F.mode === 'high_r' && !jk2Bad ? 'warn' : 'danger', 'JK2 电压传感器故障：' + sensorLabel(jk2F), 'II路电压采集通道 A2 异常 (' + sensorLabel(jk2F) + ')' + (jk2Bad ? '，PLC 误判II路失压并点亮 HL2 红灯！' : '，读数波动失真。'), '2A', '测量 JK2 ±12V 供电与 A2 信号线，必要时更换 JK2。');
      addAffected('JK2', 'II路电压传感器', sensorLabel(jk2F), jk2Bad ? 'danger' : 'warn');
    }
    if (jk11F) {
      addAlarm(jk11F.mode === 'short' ? 'danger' : 'warn', 'JK11 正对地传感器故障：' + sensorLabel(jk11F), jk11F.mode === 'short' ? '输出短路满偏，PLC2 A18 误报 I路正对地电压严重偏移！' : 'PLC2 A18 对地绝缘监测失真 (' + sensorLabel(jk11F) + ')。', '2A', '排查 JK11 ±12V/AGND 及 A18 信号线。');
      addAffected('JK11', 'I路对地传感器', sensorLabel(jk11F), jk11F.mode === 'short' ? 'danger' : 'warn');
    }
    if (jk12F) {
      addAlarm(jk12F.mode === 'short' ? 'danger' : 'warn', 'JK12 正对地传感器故障：' + sensorLabel(jk12F), jk12F.mode === 'short' ? '输出短路满偏，PLC2 A19 误报 II路正对地电压严重偏移！' : 'PLC2 A19 对地绝缘监测失真 (' + sensorLabel(jk12F) + ')。', '2A', '排查 JK12 ±12V/AGND 及 A19 信号线。');
      addAffected('JK12', 'II路对地传感器', sensorLabel(jk12F), jk12F.mode === 'short' ? 'danger' : 'warn');
    }

    if (bkQ1Neg) {
      addAlarm('danger', 'Q1 主断路器负极极(3-4)内部不通', 'Q1 手柄在合位且 +611 有电，但负极极(3-4)内部断开，导致 I路主回路无法形成闭合。', '2A', '断电用 Ω 档测 Q1 的 3 与 4 端子为 OL，更换 Q1 断路器。');
      addAffected('Q1', 'I路主断路器', '负极假合闸', 'danger');
    }
    if (fu5Open) {
      addAlarm('warn', 'I路 1A 测量熔断器 FU5 熔断', '主回路 +601/-601 与 +611/-611 实际正常，但 JK1(A1) 采不到 I路电压，自动模式将误判失压并尝试切向 II路！', '2A', '带电测 FU5 上下口压差达 600V，断电 Ω 档测 FU5 为 OL；更换 1A 熔芯。');
      addAffected('FU5', '1A测量熔断器', '熔断(误报失压)', 'warn');
    }
    if (fu7Open) {
      addAlarm('warn', 'I路负极 1A 测量熔断器 FU7 熔断', '主回路正常，但 JK1 失去 -613 回流致 I路电压采样归零，自动模式误判 I路失压！', '2A', '断电 Ω 档测 FU7 为 OL；更换 1A 熔芯。');
      addAffected('FU7', '1A测量熔断器', '熔断(JK1失电)', 'warn');
    }
    if (fu35Open) {
      addAlarm('warn', 'I路对地正极熔断器 FU35(1A) 熔断', 'JK11 失去 +614 采样，PLC2 A18 对地绝缘监测失真/报警。', '2A', '更换 FU35(1A) 熔芯。');
      addAffected('FU35', '1A对地熔断器', '熔断(JK11失电)', 'warn');
    }
    if (fu37Open) {
      addAlarm('warn', 'I路对地PE熔断器 FU37(1A) 熔断', 'JK11 失去 PE 参考地(-614)，PLC2 A18 对地电压采样失真/报警。', '2A', '更换 FU37(1A) 熔芯。');
      addAffected('FU37', '1A对地熔断器', '熔断(JK11断PE)', 'warn');
    }
    if (fu6Open) {
      addAlarm('warn', 'II路 1A 测量熔断器 FU6 熔断', 'II路主回路正常，但 JK2(A2) 采样为 0，PLC2 误判 II路失压。', '2A', '更换 II路 1A 测量熔断器 FU6。');
      addAffected('FU6', '1A测量熔断器', '熔断(误报失压)', 'warn');
    }
    if (fu8Open) {
      addAlarm('warn', 'II路负极 1A 测量熔断器 FU8 熔断', 'II路主回路正常，但 JK2 失去 -623 回流致采样归零，PLC2 误判 II路失压。', '2A', '更换 II路 1A 测量熔断器 FU8。');
      addAffected('FU8', '1A测量熔断器', '熔断(JK2失电)', 'warn');
    }
    if (fu36Open) {
      addAlarm('warn', 'II路对地正极熔断器 FU36(1A) 熔断', 'JK12 失去 +624 采样，PLC2 A19 对地绝缘监测失真/报警。', '2A', '更换 FU36(1A) 熔芯。');
      addAffected('FU36', '1A对地熔断器', '熔断(JK12失电)', 'warn');
    }
    if (fu38Open) {
      addAlarm('warn', 'II路对地PE熔断器 FU38(1A) 熔断', 'JK12 失去 PE 参考地(-624)，PLC2 A19 对地电压采样失真/报警。', '2A', '更换 FU38(1A) 熔芯。');
      addAffected('FU38', '1A对地熔断器', '熔断(JK12断PE)', 'warn');
    }

    // SA1 驱动 KA10/KA20 -> +151/+152 -> KM1/KM2 两级驱动 (改进三: 自动位按车厢号奇偶选I/II路供电!)
    var carNo = Math.max(1, Math.min(99, parseInt(ctrl.carNo, 10) || 1));
    var carCode = String(ctrl.carCode || '351415');
    var preferLine2 = (carNo % 2 === 0);
    var sb3Pressed = ctrl.sb3 || isOpen(state, '524');
    var bus111AOk = ctrl111Alive && !sb3Pressed && !isOpen(state, '+111A');
    var km1CoilOpen = isOpen(state, 'KM1_COIL');
    var ka10CoilOpen = isOpen(state, 'KA10_COIL');
    var ka20CoilOpen = isOpen(state, 'KA20_COIL');
    var km1MainStuck = isOpen(state, 'KM1_MAIN_STUCK');

    var want1 = (sa1.id === 'test1' && !isOpen(state, '540')) || (sa1.id === 'auto' && plcAlive && !sb3Pressed && (preferLine2 ? (!l2SenseOk && l1SenseOk) : l1SenseOk));
    var want2 = (sa1.id === 'test2' && !isOpen(state, '541')) || (sa1.id === 'auto' && plcAlive && !sb3Pressed && (preferLine2 ? l2SenseOk : (!l1SenseOk && l2SenseOk)));

    // 电气互锁 (支持 KM2_NC / KM1_NC 断路·虚接·短路粘连 + KA10_COIL/KA20_COIL)
    var km2NcCt = evalContact(state, 'KM2_NC', true, false, false);
    var km1NcCt = evalContact(state, 'KM1_NC', true, false, false);
    var km2NcOpen = !km2NcCt.closed;
    var km1NcOpen = !km1NcCt.closed;
    var ka10On = bus111AOk && want1 && (!want2 || km2NcCt.welded) && !isOpen(state, '+191') && km2NcCt.closed && !ka10CoilOpen;
    var ka20On = bus111AOk && want2 && !isOpen(state, '+192') && km1NcCt.closed && !ka20CoilOpen;
    var ka10AuxCt = evalContact(state, 'KA10_AUX', false, ka10On, false);
    var ka20AuxCt = evalContact(state, 'KA20_AUX', false, ka20On, false);
    var km1CoilEnergized = !!(ka10AuxCt.closed && bus111AOk && !isOpen(state, '+151'));
    var km2CoilEnergized = !!(ka20AuxCt.closed && bus111AOk && !isOpen(state, '+152'));
    var km1MainCt = evalContact(state, 'KM1_MAIN', false, km1CoilEnergized && !km1CoilOpen, true);
    var km2MainCt = evalContact(state, 'KM2_MAIN', false, km2CoilEnergized, true);
    var km1On = !!((km1MainCt.closed || km1MainStuck) && l1PreOk);
    var km2On = !!((km2MainCt.closed && (!km1On || km2MainCt.welded)) && l2PreOk);
    var km1AuxFbCt = evalContact(state, 'KM1_AUX_FB', false, km1On, false);
    var km2AuxFbCt = evalContact(state, 'KM2_AUX_FB', false, km2On, false);
    var km1AuxFbOpen = !km1AuxFbCt.closed;

    if (ka10CoilOpen) {
      addAlarm('warn', 'KA10 线圈故障 → HL1 亮橙灯！', 'I路前置驱动继电器 KA10 线圈断路/烧毁，KM1 无法吸合，柜面 HL1 显示橙色警示灯。', '4A', '断电 Ω 档测 KA10 线圈，更换继电器。');
      addAffected('KA10', 'I路驱动继电器', '线圈故障(HL1橙)', 'warn');
    }
    if (ka20CoilOpen) {
      addAlarm('warn', 'KA20 线圈故障 → HL2 亮橙灯！', 'II路前置驱动继电器 KA20 线圈断路/烧毁，KM2 无法吸合，柜面 HL2 显示橙色警示灯。', '4A', '断电 Ω 档测 KA20 线圈，更换继电器。');
      addAffected('KA20', 'II路驱动继电器', '线圈故障(HL2橙)', 'warn');
    }

    if (km1On && km2On) {
      addAlarm('danger', '极度危险：KM1 与 KM2 同时吸合/粘连！', 'I路与II路 DC600V 发生双路并行风险，请立即分断 Q1/Q2！', '2A', '立即断电检查 KM1/KM2 主触头与 KM1_NC/KM2_NC 互锁触点。');
    }
    [['KM1_NC', 'KM1常闭互锁', km1NcCt], ['KA10_AUX', 'KA10常开辅助', ka10AuxCt], ['KA20_AUX', 'KA20常开辅助', ka20AuxCt], ['KM1_MAIN', 'KM1主触头', km1MainCt], ['KM2_MAIN', 'KM2主触头', km2MainCt], ['KM2_AUX_FB', 'KM2反馈(522)', km2AuxFbCt]].forEach(function (it) {
      if (it[2].mode !== 'normal') {
        var mTxt = it[2].mode === 'open' ? '断路/甩线' : (it[2].mode === 'high_r' ? '虚接(' + it[2].r + 'Ω)' : '短路/粘连');
        addAlarm(it[2].mode === 'high_r' && !it[2].opened ? 'warn' : 'danger', it[1] + ' 故障：' + mTxt, it[1] + '处于' + mTxt + '状态。', '4A', '断电排查 ' + it[0] + ' 触点状态与接线。');
        addAffected(it[0], it[1], mTxt, it[2].mode === 'high_r' && !it[2].opened ? 'warn' : 'danger');
      }
    });
    if (km2NcCt.mode === 'high_r') {
      addAlarm(km2NcCt.opened ? 'danger' : 'warn', 'KM2 常闭互锁触点虚接 (' + km2NcCt.r + 'Ω)', 'KM2常闭互锁触点氧化高阻，导致 +191 压降/发热' + (km2NcCt.opened ? '，KA10无法吸合！' : '。'), '4A', '打磨或更换 KM2 常闭触点。');
    } else if (km2NcCt.welded) {
      addAlarm('danger', '危险：KM2 常闭互锁触点短路/粘连！', 'KM2吸合时仍不能断开 540→+191 互锁链，丧失I/II路电气互锁！', '4A', '更换 KM2 辅助触点模块。');
    }
    if (km1AuxFbCt.mode === 'high_r') {
      addAlarm('warn', 'KM1 常开辅助反馈触点(521)虚接 (' + km1AuxFbCt.r + 'Ω)', '521反馈触点接触不良' + (km1AuxFbCt.opened ? '，PLC1收不到信号误报HL1红灯！' : '。'), '7B', '检查 KM1 辅助触点(521)。');
    } else if (km1AuxFbCt.welded && !km1On) {
      addAlarm('danger', '危险：KM1 反馈触点(521)短路/粘连！', 'KM1 已释放但 PLC1 仍收到 521=ON 误报 I路供电！', '7B', '更换 KM1 辅助触点模块。');
    }

    if (isOpen(state, '+111A')) {
      addAlarm('danger', '控制线 +111A 断开', 'SB3 出线 +111A 中断，SA1 及 KA10/KA20 触点无控制电源，KM1/KM2 无法吸合。', '4A', '排查 SB3(NC) 出线 +111A 至 SA1(1)/(7) 端子。');
    }
    if (isOpen(state, '+151') && ka10On) {
      addAlarm('warn', 'KA10→KM1 线圈线 +151 断开', 'KA10 已吸合，但 +151 断线导致 KM1 线圈失电不吸合。', '5B', '测 KA10 常开出线 +151 至 KM1(A1) 通断。');
    }
    if (isOpen(state, '+152') && ka20On) {
      addAlarm('warn', 'KA20→KM2 线圈线 +152 断开', 'KA20 已吸合，但 +152 断线导致 KM2 线圈失电不吸合。', '5B', '测 KA20 常开出线 +152 至 KM2(A1) 通断。');
    }

    if (km2NcOpen) {
      addAlarm('warn', 'KM2 常闭互锁触点氧化断开', 'KM2 并未吸合，但其常闭互锁触点开路，阻断 540→+191 导致 KA10/KM1 无法吸合！', '4A', '测 540 有 110V 而 +191 为 0V，断电测 KM2 常闭触点阻值为 OL。');
      addAffected('KM2(NC)', 'KM2常闭互锁', '接触不良/开路', 'warn');
    }
    if (km1CoilOpen && km1CoilEnergized) {
      addAlarm('danger', 'KM1 接触器线圈断路', 'KA10 已吸合且测得 KM1 线圈两端有 DC110V，但 KM1 拒绝吸合！', '5B', '断电用 Ω 档测 KM1_A1 与 KM1_A2 间阻值（正常约 180Ω，断路显示 OL）。');
      addAffected('KM1', 'I路主接触器', '线圈断路', 'danger');
    }
    if (km1MainStuck) {
      addAlarm('danger', '危险：KM1 主触点烧结粘连！', '控制回路已发分断指令（线圈失电），但 KM1 主触点仍粘连不断开，DC600V 母线持续带电！', '2A', '立即断开上游 Q1 切断电源，更换主触点烧结的 KM1 接触器。');
      addAffected('KM1', 'I路主接触器', '主触点粘连', 'danger');
    }
    if (km1AuxFbOpen && km1On) {
      addAlarm('warn', 'KM1 常开辅助反馈触点(521)不良', 'KM1 实际已吸合并正常输出 600V，但 PLC1 收不到 521 反馈信号 → 误报 I路故障、HL1 亮红灯！', '7B', '确认母线有 600V 后，排查 KM1 常开辅助触点及 521 信号线。');
      addAffected('KM1(521)', '辅助反馈触点', '误报故障', 'warn');
    }

    if (isOpen(state, '-601')) {
      addAlarm('danger', 'I路DC600V负线 -601 断开', 'I路主供电无法形成回路，KM1 即使吸合也无 DC600V 输出；自动模式下若 II路正常将尝试切换或报 I路故障。', '1A', '检查 DLC1 车端连接器负极触针及柜内 Q1(3) 端子紧固状态。');
    }
    if (isOpen(state, '-600')) {
      addAlarm('danger', 'DC600V 主母线负线 -600 断开', 'KM1/KM2 输出负极开路，逆变器 NBQ1/NBQ2、充电机 CDQ、客室电热全部失去 DC600V 回路停机。', '3A', '严禁带电作业！断电检查 KM1/KM2 负极汇流排 -600 压接情况。');
      addAffected('NBQ1/NBQ2', '主逆变器1/2', '停机无输出', 'danger');
      addAffected('CDQ', 'DC110V充电机', '停止充电', 'danger');
    }
    if (isOpen(state, '+191')) {
      addAlarm('warn', 'KA10线圈正线 +191 断开', 'I路驱动继电器 KA10 无法吸合，导致 KM1 不能闭合供电。', '4A', '检查 KM2 常闭互锁触点至 KA10 线圈的 +191 连线。');
    }

    var dc600BusSourceV = km1On ? ctrl.vLine1 : (km2On ? ctrl.vLine2 : 0);
    var dc600BusOk = (km1On || km2On) && !isOpen(state, '+600') && !isOpen(state, '-600');
    var dc600BusV = dc600BusOk ? dc600BusSourceV : 0;

    // 客室电热 DR15/DR16 (coupled with FU1/FU2 fuse fault)
    var fu1FuseOpen = isOpen(state, 'FU1_FUSE');
    var fu2FuseOpen = isOpen(state, 'FU2_FUSE');
    var q15On = dc600BusOk && brOn('FU1') && !fu1FuseOpen && brOn('Q15') && !isOpen(state, '+605');
    var q16On = dc600BusOk && brOn('FU2') && !fu2FuseOpen && brOn('Q16') && !isOpen(state, '+606');
    if (fu1FuseOpen) {
      addAlarm('warn', '客室电热I熔断器 FU1(32A) 熔断', 'FU1 熔芯熔断，客室电热I(+605/DR15)失电。', '2B', '检查无短路后更换 FU1(32A)。');
      addAffected('FU1', '电热I熔断器', '熔断', 'warn');
    }
    if (fu2FuseOpen) {
      addAlarm('warn', '客室电热II熔断器 FU2(32A) 熔断', 'FU2 熔芯熔断，客室电热II(+606/DR16)失电。', '3B', '检查无短路后更换 FU2(32A)。');
      addAffected('FU2', '电热II熔断器', '熔断', 'warn');
    }

    // DC110V 漏电电流监测 (改进二: JK13/TLMK 实时耦合)
    var dc110GndIds = ['+110', '-110', '+142', '+121', '+113', '+111', '-111', '+112', '-112', '+101', '+103', '+140', '+130', '+135', '+115', '+116'];
    var dc110AnyGnd = dc110GndIds.some(function (id) { return isGround(state, id); });
    var dc110LeakInjected = isOpen(state, 'DC110_LEAK');
    var jk13Blind = !!(jk13F && (jk13F.mode === 'open' || jk13F.mode === 'ground'));
    var jk13Short = !!(jk13F && jk13F.mode === 'short');
    var dc110LeakMa = jk13Short ? 120.0 : (jk13Blind ? 0 : ((dc110LeakInjected || dc110AnyGnd) ? 68.5 : (bus110Alive ? 1.8 : 0)));
    var dc110InsulFault = jk13Short || (!jk13Blind && (dc110LeakInjected || dc110AnyGnd));
    if (dc110LeakInjected || dc110AnyGnd) {
      addAlarm('danger', 'DC110V 系统对车体漏电告警！', 'JK13/TLMK 检测到 DC110V 漏电电流 ' + dc110LeakMa.toFixed(1) + 'mA（正常 <5mA），请逐路分断照明/监控/逆变空开排查接地点！', '1E', '分别断开 Q9/Q10/Q38/Q89/Q4/Q35 观察漏电电流是否归位。');
      addAffected('JK13', 'DC110V漏电监测', '漏电' + dc110LeakMa.toFixed(1) + 'mA', 'danger');
    }

    // DC600V 绝缘监测 (JK11/JK12/JK8/JYJC)
    var posGnd = isGround(state, '+600') || isGround(state, '+601') || isGround(state, '+602') || isGround(state, '+611') || isGround(state, '+621');
    var negGnd = isGround(state, '-600') || isGround(state, '-601') || isGround(state, '-602');
    var v600PosToPE = dc600BusOk ? (posGnd ? 5 : (negGnd ? dc600BusV - 5 : dc600BusV / 2)) : 0;
    var v600NegToPE = dc600BusOk ? (negGnd ? -5 : (posGnd ? -(dc600BusV - 5) : -dc600BusV / 2)) : 0;
    var jk8Blind = !!(jk8F && (jk8F.mode === 'open' || jk8F.mode === 'ground'));
    var jk8Short = !!(jk8F && jk8F.mode === 'short');
    var leakCurrentMa = jk8Short ? 165 : (jk8Blind ? 0 : ((posGnd || negGnd) ? 118 : (ctrl.sb1 && !isOpen(state, '+118') && !r1Open ? 108 : 2.1)));
    var insulRawFault = jk8Short || (!jk8Blind && (posGnd || negGnd));
    var insulFault = (insulRawFault || (!jk8Blind && ctrl.sb1 && !r1Open)) && !isOpen(state, '200');

    if (jk8F) {
      if (jk8Short) {
        addAlarm('danger', 'JK8 漏电流传感器短路/满偏误报！', 'JK8 输出短路钳位满量程，JYJC 误读漏电流 165.0mA（超 100mA 阈值），触发 HL5 红灯误报警！', '3A', '断开 +118/A20 校验是否为 JK8 本体输出短路故障。');
        addAffected('JK8', '漏电流传感器', '短路满偏(HL5误报)', 'danger');
      } else if (jk8Blind) {
        addAlarm('danger', 'JK8 漏电流传感器失电/断线（绝缘监测盲区！）', sensorLabel(jk8F) + '，漏电流采样归零，按 SB1 自检无法触发 HL5，真实接地故障将被漏报！', '3A', '检查 JK8 ±12V 供电与 A20 穿心输出线，及时更换 JK8。');
        addAffected('JK8', '漏电流传感器', sensorLabel(jk8F) + '(盲区)', 'danger');
      } else {
        addAlarm('warn', 'JK8 漏电流传感器接线虚接 (' + jk8F.r + 'Ω)', 'A20 采样信号漂移，绝缘告警灵敏度下降。', '3A', '紧固 JK8 端子排接线。');
        addAffected('JK8', '漏电流传感器', sensorLabel(jk8F), 'warn');
      }
    }
    if (jk3F) {
      addAlarm(jk3F.mode === 'short' ? 'danger' : 'warn', 'JK3 干线电流传感器故障：' + sensorLabel(jk3F), jk3F.mode === 'short' ? '输出短路误报 DC600V 干线过流 (>350A)！' : 'PLC1 A3 干线电流采样失真/归零 (' + sensorLabel(jk3F) + ')。', '3A', '排查 JK3 ±12V/AGND 及 A3 信号线。');
      addAffected('JK3', '干线电流传感器', sensorLabel(jk3F), jk3F.mode === 'short' ? 'danger' : 'warn');
    }
    if (jk4F) {
      addAlarm(jk4F.mode === 'short' ? 'danger' : 'warn', 'JK4 电压传感器故障：' + sensorLabel(jk4F), 'DC110V 母线电压采集(PLC2 A82)异常：' + sensorLabel(jk4F) + '。', '2E', '排查 JK4 ±12V 及 A82 信号线。');
      addAffected('JK4', 'DC110V电压传感器', sensorLabel(jk4F), jk4F.mode === 'short' ? 'danger' : 'warn');
    }
    if (jk5F) {
      addAlarm(jk5F.mode === 'short' ? 'danger' : 'warn', 'JK5 蓄电池电压传感器故障：' + sensorLabel(jk5F), '蓄电池电压采集(PLC1 A5)异常：' + sensorLabel(jk5F) + '。', '2E', '排查 JK5 ±12V 及 A5 信号线。');
      addAffected('JK5', '蓄电池电压传感器', sensorLabel(jk5F), jk5F.mode === 'short' ? 'danger' : 'warn');
    }
    if (jk13F) {
      addAlarm(jk13F.mode === 'short' ? 'danger' : 'warn', 'JK13 漏电流传感器故障：' + sensorLabel(jk13F), jk13F.mode === 'short' ? '输出短路误报 DC110V 母线接地漏流！' : 'DC110V 漏电流监测失真 (' + sensorLabel(jk13F) + ')。', '2E', '排查 JK13 ±12V 及至 TLMK 输入线。');
      addAffected('JK13', 'DC110V漏电传感器', sensorLabel(jk13F), jk13F.mode === 'short' ? 'danger' : 'warn');
    }
    if (jk14F) {
      addAlarm(jk14F.mode === 'short' ? 'danger' : 'warn', 'JK14 正对地传感器故障：' + sensorLabel(jk14F), 'DC110V 正对地电压采集(PLC2 A83)异常：' + sensorLabel(jk14F) + '。', '2E', '排查 JK14 ±12V 及 A83 信号线。');
      addAffected('JK14', 'DC110V对地传感器', sensorLabel(jk14F), jk14F.mode === 'short' ? 'danger' : 'warn');
    }
    if (tlmkF) {
      addAlarm(tlmkF.mode === 'short' ? 'danger' : 'warn', 'TLMK 调理模块故障：' + sensorLabel(tlmkF), 'PLC1 A4 DC110V 绝缘与调理信号异常：' + sensorLabel(tlmkF) + '。', '2E', '排查 TLMK ±12V 供电及 A4 输出线。');
      addAffected('TLMK', 'DC110V调理模块', sensorLabel(tlmkF), tlmkF.mode === 'short' ? 'danger' : 'warn');
    }

    if (posGnd || negGnd) {
      addAlarm('danger', 'DC600V 系统接地故障', (posGnd ? '正极' : '负极') + '发生对车体接地，正对地电压偏移为 ' + v600PosToPE.toFixed(0) + 'V，JK8 漏电流 ' + leakCurrentMa.toFixed(1) + 'mA（超 JYJC 100mA 保护阈值），HL5 绝缘故障红灯点亮！', '3A', '逐路分断 Q15/Q16/Q3 及空调支路，配合绝缘表确认接地支路。');
      addAffected('JYJC', 'DC600V绝缘检测', '报警(HL5亮)', 'danger');
    }

    // 原图 2B: Q3(+603/-603 -> +631/-631) 是车下电源变换箱总开关，同时供 NBQ1/NBQ2 和 CDQ 充电机!
    var underBox600Ok = dc600BusOk && brOn('Q3') && !isOpen(state, '+603') && !isOpen(state, '-603') && !isOpen(state, '+631') && !isOpen(state, '-631');

    // 充电机 CDQ (原图 2E: Q36 接在 Q19 下游的 +111 控制母线上!) 与蓄电池充电状态
    var cdqCtrlOk = ctrl111Alive && brOn('Q36') && !isOpen(state, '+130');
    var cdqInputOk = underBox600Ok && cdqCtrlOk;
    var effective110V = cdqInputOk ? 110.2 : battV;

    if (!underBox600Ok && dc600BusOk) {
      addAlarm('danger', 'Q3 车下电源箱总开关 / +631·+603 断开', '按原图 2B，Q3 同时给 NBQ1、NBQ2 与充电机 CDQ 供 DC600V！Q3 断开将导致逆变器与充电机全部停机。', '2B', '检查 Q3(40A) 及 +631/-631、+603/-603 进出线。');
      addAffected('NBQ1/NBQ2', '主逆变器1/2', 'Q3断开失电', 'danger');
      addAffected('CDQ', 'DC110V充电机', 'Q3断开停充', 'danger');
    }
    if (!cdqCtrlOk && underBox600Ok) {
      addAlarm('warn', '充电机控制电源 Q36 / +130 中断', 'DC600V 母线正常，但充电机 CDQ 控制失电停止充电，转由蓄电池维持 DC110V！', '2E', '检查 Q36(6A) 合闸状态与 +130 连线。');
      addAffected('CDQ', 'DC110V充电机', '控制失电停充', 'warn');
    }

    // 逆变器 NBQ1 / NBQ2 输出 (原图 2E: Q35 接在 Q19 下游的 +111 控制母线上!)
    var nbqCtrlOk = ctrl111Alive && brOn('Q35') && !isOpen(state, '+135');
    var fu20Open = isOpen(state, 'FU20_FUSE');
    var fu21Open = isOpen(state, 'FU21_FUSE');
    var fu22Open = isOpen(state, 'FU22_FUSE');
    var fu23Open = isOpen(state, 'FU23_FUSE');
    var nbq1Alive = underBox600Ok && nbqCtrlOk && !isOpen(state, 'U1') && !isOpen(state, 'V1') && !isOpen(state, 'W1');
    var nbq2PhaseU = underBox600Ok && nbqCtrlOk && !isOpen(state, 'U2');
    var nbq2PhaseV = underBox600Ok && nbqCtrlOk && !isOpen(state, 'V2');
    var nbq2PhaseW = underBox600Ok && nbqCtrlOk && !isOpen(state, 'W2');
    var nbq2Alive = nbq2PhaseU && nbq2PhaseV && nbq2PhaseW;

    if (!nbqCtrlOk && underBox600Ok) {
      addAlarm('danger', '逆变器控制电源 Q35 / +135 中断', 'NBQ1/NBQ2 控制失电停止逆变输出，全车 AC380V/220V（空调、伴热、排风机、开水炉）全部失电！', '2E', '检查 Q35(6A) 与 +135 连线。');
      addAffected('NBQ1/NBQ2', '主逆变器1/2', '控制失电停机', 'danger');
    }
    var nbq1SenseBad = fu20Open || fu21Open || !!jk9F;
    var nbq2SenseBad = fu22Open || fu23Open || !!jk10F;
    if (fu20Open) {
      addAlarm('warn', '逆变器1电压测量保险 FU20(1A) 熔断', 'NBQ1 实际输出正常，但 JK9 采不到 U1A 电压信号，PLC 误报逆变器1异常。', '2B', '检查更换 FU20(1A) 熔断器。');
    }
    if (fu21Open) {
      addAlarm('warn', '逆变器1 W相测量保险 FU21(1A) 熔断', 'NBQ1 实际输出正常，但 JK9 失去 W1A 线电压参考，PLC 误报逆变器1异常。', '2B', '检查更换 FU21(1A) 熔断器。');
      addAffected('FU21', '1A测量保险', '熔断(JK9失W1A)', 'warn');
    }
    if (jk9F) {
      addAlarm(jk9F.mode === 'short' ? 'danger' : 'warn', 'JK9 逆变1电压传感器故障：' + sensorLabel(jk9F), 'NBQ1 输出电压采样(A13~A14)异常，PLC 误报逆变器1故障并点亮 HL4 红灯！', '2B', '排查 JK9 ±12V 及 A13/A14 信号线。');
      addAffected('JK9', '逆变1电压传感器', sensorLabel(jk9F), jk9F.mode === 'short' ? 'danger' : 'warn');
    }
    if (fu22Open) {
      addAlarm('warn', '逆变器2电压测量保险 FU22(1A) 熔断', 'NBQ2 实际输出正常，但 JK10 采不到 U2A 电压信号，PLC 误报逆变器2异常。', '2B', '检查更换 FU22(1A) 熔断器。');
    }
    if (fu23Open) {
      addAlarm('warn', '逆变器2 W相测量保险 FU23(1A) 熔断', 'NBQ2 实际输出正常，但 JK10 失去 W2A 线电压参考，PLC 误报逆变器2异常。', '2B', '检查更换 FU23(1A) 熔断器。');
      addAffected('FU23', '1A测量保险', '熔断(JK10失W2A)', 'warn');
    }
    if (jk10F) {
      addAlarm(jk10F.mode === 'short' ? 'danger' : 'warn', 'JK10 逆变2电压传感器故障：' + sensorLabel(jk10F), 'NBQ2 输出电压采样(A15~A16)异常，PLC 误报逆变器2故障并点亮 HL4 红灯！', '2B', '排查 JK10 ±12V 及 A15/A16 信号线。');
      addAffected('JK10', '逆变2电压传感器', sensorLabel(jk10F), jk10F.mode === 'short' ? 'danger' : 'warn');
    }
    if (jk6F) {
      addAlarm(jk6F.mode === 'short' ? 'danger' : 'warn', 'JK6 机组1电流传感器故障：' + sensorLabel(jk6F), jk6F.mode === 'short' ? '输出短路满偏，误报空调机组1过流并点亮 HL3 红灯！' : '机组1三相电流采样(A6~A8)异常：' + sensorLabel(jk6F) + '。', '4B', '排查 JK6 ±12V/AGND 及 A6~A8 信号线。');
      addAffected('JK6', '机组1电流传感器', sensorLabel(jk6F), jk6F.mode === 'short' ? 'danger' : 'warn');
    }
    if (jk7F) {
      addAlarm(jk7F.mode === 'short' ? 'danger' : 'warn', 'JK7 机组2电流传感器故障：' + sensorLabel(jk7F), jk7F.mode === 'short' ? '输出短路满偏，误报空调机组2过流并点亮 HL3 红灯！' : '机组2三相电流采样(A9~A11)异常：' + sensorLabel(jk7F) + '。', '4C', '排查 JK7 ±12V/AGND 及 A9~A11 信号线。');
      addAffected('JK7', '机组2电流传感器', sensorLabel(jk7F), jk7F.mode === 'short' ? 'danger' : 'warn');
    }

    // 单相逆变器 (原图 2E: 由独立负载母线 +121 -> Q38(25A) -> +140/-140 供电，不经 Q19!)
    var inv1InputOk = load121Ok && brOn('Q38') && !isOpen(state, '+140') && !isOpen(state, '-140');
    var czPowerOk = inv1InputOk && brOn('Q8') && !isOpen(state, 'U210') && !isOpen(state, 'N210') && !isOpen(state, 'U212') && !isOpen(state, 'N212');
    var boilerOpenAny = isOpen(state, 'U34') || isOpen(state, 'V34') || isOpen(state, 'W34');
    var boilerOk = underBox600Ok && nbqCtrlOk && nbq2Alive && brOn('Q6') && !boilerOpenAny;
    if (isOpen(state, '-140')) {
      addAlarm('warn', '单相逆变器负线 -140 断开', '单相逆变器 DC110V 失电停机，HL6 熄灭/报故障，客室交流插座 CZ 无电。', '3E', '测 Q38 下口至单相逆变器输入端电压，排查 -140 负排压接。');
      addAffected('CZ', '交流插座', '失电无输出', 'warn');
    } else if (isOpen(state, 'N210') || isOpen(state, 'N212')) {
      addAlarm('warn', '单相交流插座零线 ' + (isOpen(state, 'N210') ? 'N210' : 'N212') + ' 断开', '交流插座 CZ 无法形成回路，负载不工作；但插孔 L/N 端经负载仍带约 220V 危险电压！', '2D', '断电排查 Q8(3)/(4) 至交流插座零线端子。');
      addAffected('CZ', '交流插座', '零线断路(带电)', 'warn');
    }

    // ==================== 3. AC380V/220V 三相四线复数 KCL 中性点漂移求解 ====================
    var isoSourceOk = underBox600Ok && nbqCtrlOk && nbq2PhaseU && nbq2PhaseV && nbq2PhaseW;
    // 对称三相相电压相量 (幅值 220V，线电压 381V)
    var eU = (isoSourceOk && !isOpen(state, 'U3')) ? c(220, 0) : c(0, 0);
    var eV = (isoSourceOk && !isOpen(state, 'V3')) ? c(-110, -190.5256) : c(0, 0);
    var eW = (isoSourceOk && !isOpen(state, 'W3')) ? c(-110, 190.5256) : c(0, 0);

    // 有效单相负载功率 (考虑支路开关/零线)
    var q5On = brOn('Q5');
    var bkQ5HighR = isOpen(state, 'BK_Q5_HIGHR');
    var q17On = brOn('Q17');
    var q22On = brOn('Q22');
    var pfjBranchOk = q5On && !bkQ5HighR && ctrl.pfjEnabled && !isOpen(state, 'U7') && !isOpen(state, 'N7');

    if (bkQ5HighR && isoSourceOk && q5On) {
      addAlarm('warn', 'Q5 空开触头氧化高阻 / 假合闸', '空载测 Q5 上下口看似有电压，但带载压降严重导致排风机 PFJ 无力或停转。', '2D', '带载测 Q5(1-2) 压差明显增大，断电测触头电阻远大于 0.5Ω，需更换 Q5。');
      addAffected('Q5', '排风机空开', '触头氧化高阻', 'warn');
    }

    // 将 U/V/W 负载功率换算为等值电阻与导纳 (基准 220V)
    // U相中排风机PFJ约占 350W (若关闭则从U相扣除)
    var pU = Math.max(0, ctrl.loadU - (pfjBranchOk ? 0 : Math.min(350, ctrl.loadU * 0.3)));
    var pV = Math.max(0, ctrl.loadV);
    var pW = Math.max(0, ctrl.loadW);

    // 若该相支路全断，则导纳为 0
    var yU = (pU > 0 && isoSourceOk && !isOpen(state, 'U3')) ? (pU / (220 * 220)) : 0;
    var yV = (pV > 0 && isoSourceOk && !isOpen(state, 'V3')) ? (pV / (220 * 220)) : 0;
    var yW = (pW > 0 && isoSourceOk && !isOpen(state, 'W3')) ? (pW / (220 * 220)) : 0;

    // 零线 N3 通路导纳 (正常 0.05Ω, 虚接 5~500Ω, 断开 0)
    var n3Fault = getFault(state, 'N3');
    var rN3 = getResistance(state, 'N3', 0.05);
    var yN = isFinite(rN3) ? (1 / rN3) : 0;

    // 复数 KCL: V_N' = (E_U*Y_U + E_V*Y_V + E_W*Y_W) / (Y_U + Y_V + Y_W + Y_N)
    var num = cAdd(
      cAdd(cMul(eU, c(yU)), cMul(eV, c(yV))),
      cMul(eW, c(yW))
    );
    var denVal = yU + yV + yW + yN;
    var vN = (isoSourceOk && denVal > 1e-12) ? cDiv(num, c(denVal)) : c(0, 0);

    var uUN = cSub(eU, vN);
    var uVN = cSub(eV, vN);
    var uWN = cSub(eW, vN);

    var vNMag = cAbs(vN);
    var vUMag = isoSourceOk ? cAbs(uUN) : 0;
    var vVMag = isoSourceOk ? cAbs(uVN) : 0;
    var vWMag = isoSourceOk ? cAbs(uWN) : 0;
    var iN = isoSourceOk ? vNMag * yN : 0;

    var iU = isoSourceOk ? vUMag * yU : 0;
    var iV = isoSourceOk ? vVMag * yV : 0;
    var iW = isoSourceOk ? vWMag * yW : 0;

    var acNeutralStatus = 'normal';
    if (isoSourceOk) {
      if (isOpen(state, 'N3')) {
        acNeutralStatus = 'open';
        addAlarm(
          'danger',
          '甩交流总零线 N3 → 严重中性点漂移！',
          '中性点电位偏移至 ' + vNMag.toFixed(1) + 'V (∠' + cAng(vN).toFixed(0) + '°)！各相实测相电压：U=' + vUMag.toFixed(1) + 'V，V=' + vVMag.toFixed(1) + 'V，W=' + vWMag.toFixed(1) + 'V。',
          '2C',
          '立即断电！用万用表测各相线对原零排电压，发现严重不平衡即可判定总零线 N3 开路，重点紧固隔离变中性点及 N3 汇流排。'
        );
      } else if (n3Fault && n3Fault.type === 'high_r') {
        acNeutralStatus = 'high_r';
        var pHeat = iN * iN * rN3;
        addAlarm(
          'warn',
          '交流总零线 N3 虚接 (' + rN3.toFixed(0) + 'Ω) → 中度电压漂移',
          '零线接触电阻过大导致中性点偏移 ' + vNMag.toFixed(1) + 'V，零线电流 ' + iN.toFixed(2) + 'A，接点异常发热功率约 ' + pHeat.toFixed(0) + 'W！各相：U=' + vUMag.toFixed(1) + 'V，V=' + vVMag.toFixed(1) + 'V，W=' + vWMag.toFixed(1) + 'V。',
          '2C',
          '用红外测温仪或万用表测 N3 接点压降，断电重新打磨压接氧化松动端子。'
        );
      }

      // 判定单相设备过压/欠压后果
      var phases = [
        { k: 'U', v: vUMag, p: pU },
        { k: 'V', v: vVMag, p: pV },
        { k: 'W', v: vWMag, p: pW }
      ];
      phases.forEach(function (ph) {
        if (ph.v > 280) {
          addAlarm('danger', ph.k + '相严重过压 (' + ph.v.toFixed(1) + 'V) — 烧毁冒烟风险！', ph.k + '相单相负载(当前' + ph.p.toFixed(0) + 'W，功率最轻)承受远超220V的电压，绝缘击穿、电源板电容炸裂或设备冒烟！', '2D', '立刻切断逆变器/总电，防止扩大烧损单相设备。');
          addAffected(ph.k + '相负载', ph.k + '相单相设备', '过压烧毁(' + ph.v.toFixed(0) + 'V)', 'danger');
        } else if (ph.v > 253) {
          addAlarm('warn', ph.k + '相过压告警 (' + ph.v.toFixed(1) + 'V)', '超过 AC220V 允许上限 +15% (253V)，长期运行将严重缩短设备寿命。', '2D', '检查 N3 零线连接可靠性。');
          addAffected(ph.k + '相负载', ph.k + '相单相设备', '过压(' + ph.v.toFixed(0) + 'V)', 'warn');
        } else if (ph.v < 187 && ph.p > 0) {
          addAlarm('warn', ph.k + '相欠压告警 (' + ph.v.toFixed(1) + 'V)', '低于 AC220V 允许下限 -15% (187V)，指示灯暗淡，风机转速低或无法启动。', '2D', '检查 N3 零线及三相负载分配平衡度。');
          addAffected(ph.k + '相负载', ph.k + '相单相设备', '欠压(' + ph.v.toFixed(0) + 'V)', 'warn');
        }
      });
    }

    // 单支路甩零线 N7 (排风机 PFJ)
    var pfjN7VoltageToPE = 0;
    if (isoSourceOk && q5On && ctrl.pfjEnabled && !isOpen(state, 'U7') && isOpen(state, 'N7')) {
      pfjN7VoltageToPE = cAbs(eU); // 经电机绕组直通U3相，悬空带220V!
      addAlarm(
        'warn',
        '甩排风机支路零线 N7 — 端子悬空带电 220V！',
        '仅排风机 PFJ 电流为 0 停转，但 N7 零线端经内部绕组与火线 U7 连通，对地电位抬升至 ' + pfjN7VoltageToPE.toFixed(0) + 'V（触电隐患）！其他支路仍维持 220V 正常。',
        '2D',
        '测 PFJ 端子排 U7 与 N7 间电压≈0V、N7 对地≈220V，即可确诊支路零线 N7 断开。'
      );
      addAffected('PFJ', '排风机', '停转(N7带220V)', 'warn');
    } else if (!pfjBranchOk && isoSourceOk) {
      addAffected('PFJ', '排风机', '停机', 'info');
    }

    // 伴热 1/2 零线断开提示
    if (isoSourceOk && q17On && isOpen(state, 'N31')) {
      addAlarm('warn', '集便伴热1零线 N31 断开', '集便器伴热1失去零线回路，控制电源及单相伴热带工作异常。', '2D', '检查 Q17(8) 至集便伴热1端子排 N31 压接。');
      addAffected('BH1', '集便伴热1', '零线开路', 'warn');
    }
    if (isoSourceOk && q22On && isOpen(state, 'N32')) {
      addAlarm('warn', '集便伴热2零线 N32 断开', '集便器伴热2失去零线回路。', '2D', '检查 Q22(8) 至集便伴热2端子排 N32 压接。');
      addAffected('BH2', '集便伴热2', '零线开路', 'warn');
    }

    // ==================== 4. 空调机组1/2 与 PLC1 阶梯控制 ====================
    var bkQ4Neg = isOpen(state, 'BK_Q4_NEG');
    var hvacCtrlPosOk = ctrl111Alive && q4On && !isOpen(state, '+112');
    var hvacCtrlNegOk = ctrl111NegOk && !isOpen(state, '-112') && !bkQ4Neg;
    var hvacCtrlAlive = hvacCtrlPosOk && hvacCtrlNegOk;

    if (bkQ4Neg) {
      addAlarm('danger', 'Q4 空开负极极(3-4)内部假合闸/不通', 'Q4 手柄在“合位”，但负极触头内部开路导致 -112 失电，空调机组全部停机！', '5A', '断电用 Ω 档测 Q4_3 与 Q4_4 阻值为 OL，或带电测 Q4_4 对 PE 浮空 110V。');
      addAffected('Q4', '空调控制空开', '负极假合闸', 'danger');
    }
    if (isOpen(state, '-112')) {
      addAlarm('danger', '空调控制总负线 -112 断开', '空调接触器 KM11~KM29 与 KA3/KA4 全部失电释放，空调机组停机；主供电、充电机与客室照明不受影响。', '5A', '检查 Q4(4) 出线 -112 至 KM11~KM29 线圈公共负端。');
      addAffected('HVAC1/2', '空调机组1/2', '控制失电停机', 'danger');
    }

    var pt100Ok = plcAlive && !isOpen(state, 'PT100_WA');
    var tempDiff = ctrl.indoorTemp - ctrl.setTemp;
    var hvacMode = 'stop';
    var hvacLabel = '停止';
    var cmd = {
      ventWeak1: false, ventStrong1: false, cond1: false, comp11: false, comp12: false, heat11: false, heat12: false,
      ventWeak2: false, ventStrong2: false, cond2: false, comp21: false, comp22: false, heat21: false, heat22: false,
      dr15: false, dr16: false
    };

    // KA3 / KA4 线圈与全部 16 路硬接线辅助触点 (问题十)
    var ka4CoilOk = !!(hvacCtrlAlive && sa2.id === 'test_cool' && !isOpen(state, 'KA4_COIL'));
    var ka3CoilOk = !!(hvacCtrlAlive && sa2.id === 'test_heat' && !isOpen(state, 'KA3_COIL'));
    var q41FeedOk = !!(hvacCtrlAlive && brOn('Q41'));
    var q42FeedOk = !!(hvacCtrlAlive && brOn('Q42'));

    var ka4_555 = evalContact(state, 'KA4_555', false, ka4CoilOk, false);
    var ka4_565 = evalContact(state, 'KA4_565', false, ka4CoilOk, false);
    var ka4_556 = evalContact(state, 'KA4_556', false, ka4CoilOk, false);
    var ka4_566 = evalContact(state, 'KA4_566', false, ka4CoilOk, false);
    var ka4_187 = evalContact(state, 'KA4_187', false, ka4CoilOk && q41FeedOk, false);
    var ka4_387 = evalContact(state, 'KA4_387', false, ka4CoilOk && q41FeedOk, false);
    var ka4_287 = evalContact(state, 'KA4_287', false, ka4CoilOk && q42FeedOk, false);
    var ka4_487 = evalContact(state, 'KA4_487', false, ka4CoilOk && q42FeedOk, false);

    var ka3_554 = evalContact(state, 'KA3_554', false, ka3CoilOk, false);
    var ka3_564 = evalContact(state, 'KA3_564', false, ka3CoilOk, false);
    var ka3_63  = evalContact(state, 'KA3_63',  false, ka3CoilOk && q41FeedOk, false);
    var ka3_67  = evalContact(state, 'KA3_67',  false, ka3CoilOk && q41FeedOk, false);
    var ka3_557 = evalContact(state, 'KA3_557', false, ka3CoilOk && q41FeedOk, false);
    var ka3_43  = evalContact(state, 'KA3_43',  false, ka3CoilOk && q42FeedOk, false);
    var ka3_45  = evalContact(state, 'KA3_45',  false, ka3CoilOk && q42FeedOk, false);
    var ka3_567 = evalContact(state, 'KA3_567', false, ka3CoilOk && q42FeedOk, false);

    var kaList = [
      ['KA4_555', 'KA4(555 强风1)', ka4_555], ['KA4_565', 'KA4(565 强风2)', ka4_565],
      ['KA4_556', 'KA4(556 冷凝1)', ka4_556], ['KA4_566', 'KA4(566 冷凝2)', ka4_566],
      ['KA4_187', 'KA4(187 制冷1-1)', ka4_187], ['KA4_387', 'KA4(387 制冷2-1)', ka4_387],
      ['KA4_287', 'KA4(287 制冷1-2)', ka4_287], ['KA4_487', 'KA4(487 制冷2-2)', ka4_487],
      ['KA3_554', 'KA3(554 弱风1)', ka3_554], ['KA3_564', 'KA3(564 弱风2)', ka3_564],
      ['KA3_63',  'KA3(63 制暖1-1)', ka3_63], ['KA3_67',  'KA3(67 制暖2-1)', ka3_67],
      ['KA3_557', 'KA3(557 电热I)', ka3_557], ['KA3_43',  'KA3(43 制暖1-2)', ka3_43],
      ['KA3_45',  'KA3(45 制暖2-2)', ka3_45], ['KA3_567', 'KA3(567 电热II)', ka3_567]
    ];
    kaList.forEach(function (it) {
      if (it[2].mode !== 'normal') {
        var mt = it[2].mode === 'open' ? '断路/甩线' : (it[2].mode === 'high_r' ? '虚接(' + it[2].r + 'Ω)' : '短路/粘连');
        addAlarm(it[2].mode === 'high_r' && !it[2].opened ? 'warn' : 'danger', it[1] + ' 触头故障：' + mt, it[1] + '辅助常开触点异常 (' + mt + ')。', '5A', '检查 ' + it[0] + ' 触头通断及接线紧固度。');
        addAffected(it[0], it[1], mt, it[2].mode === 'high_r' && !it[2].opened ? 'warn' : 'danger');
      }
    });
    if (isOpen(state, 'KA4_COIL') && sa2.id === 'test_cool') {
      addAlarm('danger', 'KA4 试验冷继电器线圈断路', 'SA2在试验冷位置，但 KA4 线圈断路导致无法吸合！', '5A', '断电 Ω 档测 KA4 线圈阻值。');
      addAffected('KA4', '试验冷继电器', '线圈断路', 'danger');
    }
    if (isOpen(state, 'KA3_COIL') && sa2.id === 'test_heat') {
      addAlarm('danger', 'KA3 试验暖继电器线圈断路', 'SA2在试验暖位置，但 KA3 线圈断路导致无法吸合！', '5A', '断电 Ω 档测 KA3 线圈阻值。');
      addAffected('KA3', '试验暖继电器', '线圈断路', 'danger');
    }

    if (sa2.id === 'test_cool') {
      hvacMode = 'test_cool';
      hvacLabel = '试验冷 (KA4硬接线·强风)';
      if (hvacCtrlAlive) {
        cmd.ventStrong1 = ka4_555.closed;
        cmd.ventStrong2 = ka4_565.closed;
        cmd.ventWeak1 = false;
        cmd.ventWeak2 = false;
        cmd.cond1 = ka4_556.closed;
        cmd.cond2 = ka4_566.closed;
        cmd.comp11 = ka4_187.closed;
        cmd.comp21 = ka4_387.closed;
        cmd.comp12 = ka4_287.closed;
        cmd.comp22 = ka4_487.closed;
      }
    } else if (sa2.id === 'test_heat') {
      hvacMode = 'test_heat';
      hvacLabel = '试验暖 (KA3硬接线·弱风)';
      if (hvacCtrlAlive) {
        cmd.ventWeak1 = ka3_554.closed;
        cmd.ventWeak2 = ka3_564.closed;
        cmd.ventStrong1 = false;
        cmd.ventStrong2 = false;
        cmd.heat11 = ka3_63.closed;
        cmd.heat21 = ka3_67.closed;
        cmd.heat12 = ka3_43.closed;
        cmd.heat22 = ka3_45.closed;
        cmd.dr15 = q15On && ka3_557.closed;
        cmd.dr16 = q16On && ka3_567.closed;
      }
    } else if (sa2.id === 'auto') {
      if (!plcAlive) {
        hvacMode = 'plc_offline';
        hvacLabel = '自动失效 (PLC离线)';
      } else if (!pt100Ok) {
        hvacMode = 'sensor_fault';
        hvacLabel = '自动失效 (PT100断线)';
        addAlarm('warn', '温度传感器 ST (PT100) 断线', 'WA/TE 接线开路，PLC1 测温超限（>150℃或溢出），自动制冷/制暖逻辑已封锁！', '7A', '在 PLC1 模拟量端子排测量 PT100 电阻（25℃应约 109.7Ω）。');
        addAffected('ST', 'PT100温度传感器', '断线故障', 'warn');
      } else if (hvacCtrlAlive) {
        // 按图纸 5B-6C 自动制冷/制暖阶梯图 (动差值 1.5℃)
        if (tempDiff >= 3.0) {
          hvacMode = 'full_cool'; hvacLabel = '全冷 (ΔT=' + tempDiff.toFixed(1) + '℃)';
          cmd.ventStrong1 = cmd.ventStrong2 = true;
          cmd.cond1 = cmd.cond2 = true;
          cmd.comp11 = cmd.comp12 = cmd.comp21 = cmd.comp22 = true;
        } else if (tempDiff >= 1.5) {
          hvacMode = 'half_cool'; hvacLabel = '半冷 (ΔT=' + tempDiff.toFixed(1) + '℃)';
          cmd.ventStrong1 = cmd.ventStrong2 = true;
          cmd.cond1 = cmd.cond2 = true;
          cmd.comp11 = cmd.comp21 = true;
        } else if (tempDiff <= -3.0) {
          hvacMode = 'full_heat'; hvacLabel = '全暖 (ΔT=' + tempDiff.toFixed(1) + '℃)';
          cmd.ventWeak1 = cmd.ventWeak2 = true;
          cmd.heat11 = cmd.heat12 = cmd.heat21 = cmd.heat22 = true;
          cmd.dr15 = q15On; cmd.dr16 = q16On;
        } else if (tempDiff <= -1.5) {
          hvacMode = 'half_heat'; hvacLabel = '半暖 (ΔT=' + tempDiff.toFixed(1) + '℃)';
          cmd.ventWeak1 = cmd.ventWeak2 = true;
          cmd.heat11 = cmd.heat21 = true;
          cmd.dr15 = q15On;
        } else {
          hvacMode = 'vent'; hvacLabel = '通风 (ΔT=' + tempDiff.toFixed(1) + '℃)';
          cmd.ventWeak1 = cmd.ventWeak2 = true;
        }
      }
    }

    // 若KA3/KA4某触点短路/粘连，即使在 stop/auto 下也会异常强送该硬接线支路
    if (hvacCtrlAlive && sa2.id !== 'test_cool') {
      if (ka4_555.welded) cmd.ventStrong1 = true;
      if (ka4_565.welded) cmd.ventStrong2 = true;
      if (ka4_556.welded) cmd.cond1 = true;
      if (ka4_566.welded) cmd.cond2 = true;
      if (ka4_187.welded) cmd.comp11 = true;
      if (ka4_387.welded) cmd.comp21 = true;
      if (ka4_287.welded) cmd.comp12 = true;
      if (ka4_487.welded) cmd.comp22 = true;
    }
    if (hvacCtrlAlive && sa2.id !== 'test_heat') {
      if (ka3_554.welded) cmd.ventWeak1 = true;
      if (ka3_564.welded) cmd.ventWeak2 = true;
      if (ka3_63.welded) cmd.heat11 = true;
      if (ka3_67.welded) cmd.heat21 = true;
      if (ka3_557.welded && q15On) cmd.dr15 = true;
      if (ka3_43.welded) cmd.heat12 = true;
      if (ka3_45.welded) cmd.heat22 = true;
      if (ka3_567.welded && q16On) cmd.dr16 = true;
    }

    // 三相电机缺相检测与热继电器过载 + 空调制冷循环机电耦合联锁 (严格按图纸8C & 制冷原理图)
    var q11On = brOn('Q11') && nbq1Alive;
    var q21On = brOn('Q21') && nbq2Alive;
    var bkQ11Ph = isOpen(state, 'BK_Q11_PH');
    var km16MainCt = evalContact(state, 'KM16_MAIN_U', false, true, true);
    var km16MainU = km16MainCt.mode === 'open' || (km16MainCt.mode === 'high_r' && km16MainCt.opened);
    var fr11Ct = evalContact(state, 'FR11_NC', true, false, false);
    var fr12Ct = evalContact(state, 'FR12_NC', true, false, false);
    var fr14Ct = evalContact(state, 'FR14_NC', true, false, false);
    var fr11Open = !fr11Ct.closed;
    var fr12Open = !fr12Ct.closed;
    var fr14Open = !fr14Ct.closed;
    var fa16Ct = evalContact(state, 'FA16_NC', true, false, false);
    var fa17Ct = evalContact(state, 'FA17_NC', true, false, false);
    var km11CoilOpen = isOpen(state, 'KM11_COIL');
    var km12CoilOpen = isOpen(state, 'KM12_COIL');
    var km14CoilOpen = isOpen(state, 'KM14_COIL');
    var fp11SwOpen = isOpen(state, 'FP11_SW');
    var evapRev1 = isOpen(state, 'HVAC_EVAP_REV1');
    var condRev1 = isOpen(state, 'HVAC_COND_REV1');
    var evap1DirtyMode = (getFault(state, 'HVAC_EVAP1_DIRTY') || {}).type || 'normal';
    var lp1Mode = (getFault(state, 'HVAC_LP1_LEAK') || {}).type || 'normal';
    var hp1Mode = (getFault(state, 'HVAC_HP1_DIRTY') || {}).type || 'normal';
    var filter1Mode = (getFault(state, 'HVAC_FILTER1_CLOG') || {}).type || 'normal';
    var lp2Mode = (getFault(state, 'HVAC_LP2_LEAK') || {}).type || 'normal';
    var hp2Mode = (getFault(state, 'HVAC_HP2_DIRTY') || {}).type || 'normal';
    var filter2Mode = (getFault(state, 'HVAC_FILTER2_CLOG') || {}).type || 'normal';
    var hp2SwOpen = isOpen(state, 'HVAC_HP2_SW');
    var ft13Open = isOpen(state, 'HVAC_FT13_OT');
    var ft14Open = isOpen(state, 'HVAC_FT14_OT');

    // PLC1 梯形图辅助触点 (问题一强弱风严格互锁 + 问题七全部KM/FA/KA触头故障)
    var km11NcCt = evalContact(state, 'KM11_NC', true, false, false);
    var km12NcCt = evalContact(state, 'KM12_NC', true, false, false);
    var km12NoCt = evalContact(state, 'KM12_NO', false, true, false);
    var km14NoCt = evalContact(state, 'KM14_NO', false, true, false);
    var km14NcCt = evalContact(state, 'KM14_NC', true, false, false);
    var km11NoCt = evalContact(state, 'KM11_NO', false, true, false);
    var ka11AuxCt = evalContact(state, 'KA11_AUX', true, false, false);
    var ka12AuxCt = evalContact(state, 'KA12_AUX', true, false, false);
    var ka13AuxCt = evalContact(state, 'KA13_AUX', true, false, false);
    var ka14AuxCt = evalContact(state, 'KA14_AUX', true, false, false);
    var ka8AuxCt = evalContact(state, 'KA8_AUX', false, true, false);
    var ka9AuxCt = evalContact(state, 'KA9_AUX', false, true, false);

    // 车外环境温度 → 双空调顶冷凝器热力学压力模型 (-30℃ ~ 50℃)
    var ambT = typeof ctrl.ambientTemp === 'number' ? ctrl.ambientTemp : 32;
    var staticT = ambT < ctrl.indoorTemp ? ambT : (0.75 * ambT + 0.25 * ctrl.indoorTemp);
    var staticP = satPressureMPa(staticT);
    var runCondT = ambT + 13.5 + Math.max(0, ambT - 35) * 0.50;
    var runHpBase = satPressureMPa(runCondT);
    var runEvapT = Math.min(runCondT - 4, 3.0 + (ctrl.indoorTemp - 28) * 0.45 + (ambT - 32) * 0.48);
    var runLpBase = satPressureMPa(runEvapT);
    var envStaticLpTrip = staticP <= 0.19;
    var envCoolHpTrip = runHpBase >= 2.90;
    var envCoolLpTrip = runLpBase <= 0.19;
    var ratedCompA = Math.max(6.8, Math.min(10.5, Number((8.0 + (ambT - 32) * 0.08).toFixed(1))));
    var dirtyHp = Math.max(3.02, satPressureMPa(runCondT + 23.5));

    // 制冷系统物理耦合评估函数 (支持 铜管漏点/充注过量·不足/过滤器半堵·全堵/冷凝·蒸发三档灰尘/风机反转)
    function evalRefrigSys(lpM, hpM, filtM, evapM, condRev, evapRev, want, swOpen, baseHpOff, baseLpOff) {
      var hp = want ? Math.max(0.02, runHpBase + baseHpOff) : staticP;
      var lp = want ? Math.max(0.02, runLpBase + baseLpOff) : staticP;
      var iMult = 1.0;
      var capMult = 1.0;
      var leaked = lpM === 'open';
      var filterFull = filtM === 'open';
      var filterHalf = filtM === 'half_clog';
      var condHeavy = hpM === 'open';
      var evapHeavy = evapM === 'open';
      var hpTrip = !!(swOpen || envCoolHpTrip);
      var lpTrip = !!(swOpen || envStaticLpTrip || envCoolLpTrip);

      if (leaked) {
        hp = Math.min(0.45, staticP);
        lp = Math.min(0.14, staticP);
        capMult = 0;
        lpTrip = true;
      } else {
        if (lpM === 'undercharge') { hp -= 0.38; lp -= 0.16; iMult *= 0.82; capMult *= 0.55; }
        else if (lpM === 'overcharge') { hp += 0.58; lp += 0.08; iMult *= 1.22; capMult *= 0.90; }

        if (filterFull) { hp = Math.max(hp, 2.55); lp = 0.13; capMult = 0; lpTrip = true; }
        else if (filterHalf) { hp += 0.28; lp = Math.max(0.22, lp - 0.18); iMult *= 0.90; capMult *= 0.60; }

        if (condHeavy) { hp = Math.max(dirtyHp, 3.02); lp = Math.max(lp, 0.62); iMult *= 1.32; capMult *= 0.35; hpTrip = true; }
        else if (hpM === 'dust_mid') { hp += 0.55; lp += 0.05; iMult *= 1.18; capMult *= 0.78; }
        else if (hpM === 'dust_light') { hp += 0.22; lp += 0.02; iMult *= 1.08; capMult *= 0.93; }

        if (evapHeavy) { lp = Math.min(lp, 0.15); hp -= 0.25; iMult *= 0.78; capMult = 0; lpTrip = true; }
        else if (evapM === 'dust_mid') { lp -= 0.14; hp -= 0.15; iMult *= 0.88; capMult *= 0.72; }
        else if (evapM === 'dust_light') { lp -= 0.05; hp -= 0.06; iMult *= 0.95; capMult *= 0.90; }

        if (want && condRev) { hp = Math.max(dirtyHp, 3.05); lp = Math.max(lp, 0.66); iMult *= 1.30; capMult = 0; hpTrip = true; }
        if (want && evapRev) { lp = Math.min(lp, 0.16); hp -= 0.20; iMult *= 0.80; capMult = 0; lpTrip = true; }

        if (want && hp >= 2.90) hpTrip = true;
        if (want && lp <= 0.19) lpTrip = true;
      }
      hp = Math.max(0.02, Number(hp.toFixed(2)));
      lp = Math.max(0.02, Number(lp.toFixed(2)));
      var estCurrent = want ? Number((ratedCompA * iMult).toFixed(1)) : 0;
      return {
        hp: hp, lp: lp, hpTrip: hpTrip, lpTrip: lpTrip, tripped: hpTrip || lpTrip,
        currentA: estCurrent, capMult: capMult,
        leaked: leaked, chargeMode: lpM, filterMode: filtM, condDust: hpM, evapDust: evapM,
        clogged: filterFull, halfClog: filterHalf, dirty: condHeavy, condRev: condRev, evapRev: evapRev
      };
    }

    // 1号机组严格互锁链 (问题一: 试验冷仅强风KM12吸合, 试验暖仅弱风KM11吸合! + 改进五 KM11/KM12 线圈故障)
    var km12CoilOn = !!(hvacCtrlAlive && cmd.ventStrong1 && !fr12Open && km11NcCt.closed && !km12CoilOpen);
    var km11CoilOn = !!(hvacCtrlAlive && cmd.ventWeak1 && (!km12CoilOn || km12NcCt.welded) && !fr11Open && km12NcCt.closed && !km11CoilOpen);
    var km12MainCt = evalContact(state, 'KM12_MAIN', false, km12CoilOn, true);
    var km11MainCt = evalContact(state, 'KM11_MAIN', false, km11CoilOn, true);
    var m12Strong = !!(q11On && !bkQ11Ph && !isOpen(state, 'U12') && km12MainCt.closed);
    var m11Weak = !!(q11On && !bkQ11Ph && !isOpen(state, 'U11') && km11MainCt.closed);
    var m11Running = m11Weak || m12Strong;
    var km14CoilOn = !!(hvacCtrlAlive && (km12CoilOn || km12NoCt.welded) && km12NoCt.closed && cmd.cond1 && !fr14Open && !km14CoilOpen);
    var km14MainCt = evalContact(state, 'KM14_MAIN', false, km14CoilOn, true);
    var m14Running = !!(q11On && !bkQ11Ph && !isOpen(state, 'U14') && km14MainCt.closed);

    var u1Want1 = !!(cmd.comp11 && q11On && (m14Running || km14NoCt.welded) && km14NoCt.closed && fa16Ct.closed && ka11AuxCt.closed);
    var u1Want2 = !!(cmd.comp12 && q11On && (m14Running || km14NoCt.welded) && km14NoCt.closed && fa17Ct.closed && ka12AuxCt.closed);
    var u1EnvHp1 = u1Want1 && envCoolHpTrip;
    var u1EnvHp2 = u1Want2 && envCoolHpTrip;
    var u1EnvLp1 = envStaticLpTrip || (u1Want1 && envCoolLpTrip);
    var u1EnvLp2 = envStaticLpTrip || (u1Want2 && envCoolLpTrip);

    var sys1Eval = evalRefrigSys(lp1Mode, hp1Mode, filter1Mode, evap1DirtyMode, condRev1 && m14Running, evapRev1 && m11Running, u1Want1, fp11SwOpen, 0, 0);
    var sys2Eval = evalRefrigSys(lp2Mode, hp2Mode, filter2Mode, evap1DirtyMode, condRev1 && m14Running, evapRev1 && m11Running, u1Want2, hp2SwOpen, -0.02, 0.01);
    var fp11Tripped = sys1Eval.tripped;
    var fp12Tripped = sys2Eval.tripped;
    var lp1Leak = lp1Mode === 'open';
    var hp1Dirty = hp1Mode === 'open';
    var filter1Clog = filter1Mode === 'open';
    var lp2Leak = lp2Mode === 'open';
    // 蒸发风机反转或蒸发器重度全堵在制暖时触发 70±5℃ 超温保护
    var ft13RevOt = !!(m11Running && cmd.heat11 && (evapRev1 || evap1DirtyMode === 'open'));
    var ft14RevOt = !!(m11Running && cmd.heat12 && (evapRev1 || evap1DirtyMode === 'open'));
    var ft13EffOpen = ft13Open || ft13RevOt;
    var ft14EffOpen = ft14Open || ft14RevOt;

    var comp11Fault = false;
    var comp11Current = 0;
    var hvacFault = !hvacCtrlAlive || !pt100Ok || bkQ11Ph || km16MainU || !fa16Ct.closed || !fa17Ct.closed || !!jk6F || !!jk7F || fr11Open || fr12Open || fr14Open || km14CoilOpen || fp11SwOpen || lp1Leak || hp1Dirty || filter1Clog || lp2Leak || hp2SwOpen || hp2Mode === 'open' || filter2Mode === 'open' || evap1DirtyMode === 'open' || evapRev1 || condRev1 || (u1Want1 && (sys1Eval.hpTrip || sys1Eval.lpTrip)) || (u1Want2 && (sys2Eval.hpTrip || sys2Eval.lpTrip)) || ft13EffOpen || ft14EffOpen || isOpen(state, 'U16') || isOpen(state, 'V16') || isOpen(state, 'W16') || isOpen(state, 'U26') || isOpen(state, 'U17') || isOpen(state, 'U27');

    if (km11CoilOpen) { addAlarm('warn', 'KM11 线圈故障 → HL3 亮橙灯！', '1号机组弱风接触器 KM11 线圈断路/烧毁，弱风无法启动。', '7C', '断电 Ω 档测 KM11 线圈并更换。'); addAffected('KM11', '弱风1接触器', '线圈故障(HL3橙)', 'warn'); }
    if (km12CoilOpen) { addAlarm('warn', 'KM12 线圈故障 → HL3 亮橙灯！', '1号机组强风接触器 KM12 线圈断路/烧毁，强风无法启动并联锁闭锁冷凝风机/压缩机。', '7C', '断电 Ω 档测 KM12 线圈并更换。'); addAffected('KM12', '强风1接触器', '线圈故障(HL3橙)', 'warn'); }

    if (fr11Open) {
      var fr11Txt = fr11Ct.thermalTrip ? faultModeText(fr11Ct.thermalTrip) : '过载断开';
      addAlarm('danger', '通风机1热继电器 FR11 ' + fr11Txt + ' (报508)', '机组1蒸发风机停转，按图纸8C联锁切断整台机组1（冷凝风机、压缩机、预热器全部闭锁）！', '8C', '查 FR11 热保护原因(过热/过流/不平衡/缺相)及 554→KM11 回路。');
      addAffected('FR11', '通风机热继电器', fr11Txt, 'danger');
    }
    if (fr12Open && cmd.ventStrong1) {
      var fr12Txt = fr12Ct.thermalTrip ? faultModeText(fr12Ct.thermalTrip) : '断开';
      addAlarm('danger', '通风机1强风热继电器 FR12 ' + fr12Txt + ' (报510)', '机组1强风 KM12 断开，按图纸8C联锁闭锁冷凝风机 M14 及压缩机 M16/M17！', '8C', '查 FR12 热保护原因(过热/过流/不平衡/缺相)及 555→KM12 回路。');
      addAffected('FR12', '强风热继电器', fr12Txt, 'danger');
    }
    if (fr14Open && m11Running && cmd.cond1) {
      var fr14Txt = fr14Ct.thermalTrip ? faultModeText(fr14Ct.thermalTrip) : '断开';
      addAlarm('danger', '冷凝风机热继电器 FR14 ' + fr14Txt + ' (报530)', '冷凝风机 M14 停转，电气联锁闭锁压缩机1-1/1-2，防止无散热憋压爆管！', '8C', '查 FR14 热保护原因(过热/过流/不平衡/缺相)与 556→KM14 回路。');
      addAffected('FR14', '冷凝热继电器', fr14Txt, 'danger');
    }
    if (km14CoilOpen && m11Running && cmd.cond1) {
      addAlarm('danger', '冷凝风机接触器 KM14 线圈断路', '556 线有电但 KM14 不吸合，冷凝风机停转并电气联锁闭锁压缩机1-1/1-2！', '8C', '测 KM14 线圈两端应为 110V，断电 Ω 档测线圈阻值。');
      addAffected('KM14', '冷凝风机接触器', '线圈断路', 'danger');
    }
    if (bkQ11Ph && q11On) {
      addAlarm('danger', 'Q11 总空开 V 相单极触头烧蚀！', '手柄在合位但 V 相内部断开，空调机组1风机与压缩机全部缺相运行并触发过载跳闸！', '4B', '逐极测量 Q11 上下口，更换烧蚀的 D40A 总空开 Q11。');
      addAffected('Q11', '机组1总空开', '单极烧蚀缺相', 'danger');
    }
    if (fp11SwOpen && m14Running && cmd.comp11) {
      addAlarm('warn', '压缩机1-1 压力开关 FP11 断开', '风机与冷凝风机运行正常，但 FP11 高/低压保护断开闭锁 KM16，压缩机1-1 无法启动。', '7A', '测 187=110V、189=0V，排查制冷剂压力及 FP11 触点通断。');
      addAffected('FP11', '压力开关FP11', '断开闭锁M16', 'warn');
    }
    if (lp1Leak) {
      addAlarm('danger', '系统1冷媒泄漏 / 低压保护 LP1 动作！', '系统1低压跌至 0.14MPa（KLD-29 LP保护: 0.19±0.05MPa断开 / 0.32±0.05MPa接通），LP1(FP11) 断开切断 KM16，风机照转但吹自然风不制冷。', '制冷1', '测 187=110V、189=0V，配合压力表查漏补氟（R407C/R22 按铭牌）。');
      addAffected('LP1', '系统1低压开关', '动作(0.14MPa)', 'danger');
    }
    if (hp1Dirty) {
      addAlarm('danger', '冷凝器1脏堵 / 高压保护 HP1 动作！', '系统1散热不良高压飙升至 3.02MPa（KLD-29 HP保护: 2.9±0.1MPa断开 / 2.4±0.15MPa接通），HP1(FP11) 断开保护压缩机。', '制冷1', '测 187=110V、189=0V，清洗冷凝器1翅片并核查冷凝风机转向与风量。');
      addAffected('HP1', '系统1高压开关', '动作(3.02MPa)', 'danger');
    }
    if (filter1Clog) {
      addAlarm('warn', '系统1干燥过滤器 / 毛细管冰堵脏堵', '节流受阻致高压偏高(2.55MPa)且低压骤降(0.13MPa)，触发 LP1(0.19±0.05MPa) 停机。', '制冷1', '检查干燥过滤器前后温差（正常不应结霜），必要时抽真空更换过滤器。');
      addAffected('Filter1', '干燥过滤器1', '堵塞(0.13MPa)', 'warn');
    }
    if (lp2Leak) {
      addAlarm('danger', '系统2冷媒泄漏 / 低压保护 LP2 动作', '系统2低压跌至 0.14MPa（LP: 0.19±0.05MPa断开），LP2(FP12) 断开切断压缩机1-2 KM17。', '制冷1', '测 287=110V、289=0V，查漏保压修复。');
      addAffected('LP2', '系统2低压开关', '动作(0.14MPa)', 'danger');
    }
    if (hp2SwOpen) {
      addAlarm('warn', '系统2高压开关 HP2(FP12) 误断开', '系统2压力正常但 HP2 开关触点开路，闭锁压缩机1-2 KM17。', '7A', '断电 Ω 档测 287↔289 为 OL，更换压力开关。');
      addAffected('HP2', '系统2高压开关', '触点开路', 'warn');
    }
    if (ft13EffOpen && m11Running && cmd.heat11) {
      addAlarm('warn', '空气预热器1-1 超温保护 FT13 动作 (70±5℃)！', (ft13RevOt ? '因蒸发风机反转或蒸发器全堵导致风道积热超 70±5℃，' : '') + '制暖工况下切断 63→64→KM18，预热器 DR11 停止加热。', '7A', '测 63=110V、64=0V，检查风道灰尘、风机转向与 FT13(70±5℃) 开关。');
      addAffected('FT13', '超温保护FT13', '超温70±5℃断', 'warn');
    }
    if (ft14EffOpen && m11Running && cmd.heat12) {
      addAlarm('warn', '空气预热器1-2 超温保护 FT14 动作 (70±5℃)', (ft14RevOt ? '因蒸发风机反转或蒸发器全堵导致风道积热超 70±5℃，' : '') + '制暖工况下切断 43→44→KM19，预热器 DR12 停止加热。', '7A', '排查预热器1-2风道、风机转向与 FT14(70±5℃) 通断。');
      addAffected('FT14', '超温保护FT14', '超温70±5℃断', 'warn');
    }

    if (cmd.comp11 && q11On && (m14Running || bkQ11Ph) && !fp11Tripped) {
      var missing11 = bkQ11Ph || km16MainU || isOpen(state, 'U16') || isOpen(state, 'V16') || isOpen(state, 'W16');
      if (missing11) {
        comp11Fault = true;
        comp11Current = ratedCompA * 1.732; // 缺相放大 1.73倍 (>13.2A 热继整定值)
        var causeTxt = bkQ11Ph ? 'Q11 V相触头烧蚀' : (km16MainU ? 'KM16 U相主触点烧蚀' : '压缩机缺相(甩线)');
        addAlarm('danger', '压缩机1-1 缺相过载！FA16 跳闸 (' + causeTxt + ')', '压缩机 M16 三相电源缺相（当前电流升至 ' + comp11Current.toFixed(1) + 'A，超 KLD-29 热继 13.2A 整定值），热继电器 FA16 积分发热跳闸切断 KM16！', '4B', '断电测 Q11/KM16 上下口及 M16 三相绕组与 U16/V16/W16 通断。');
        addAffected('M16', '压缩机1-1', '缺相跳闸(' + comp11Current.toFixed(1) + 'A)', 'danger');
        addAffected('FA16', '热继电器FA16', '过载动作', 'danger');
      } else {
        comp11Current = sys1Eval.currentA;
      }
    }

    // 2号空调机组对称联锁 (KLD-29 + 问题一强弱风严格互锁 + 问题七全部KM/FA/KA触头 + 改进五 KM21/KM22 线圈)
    var fr21Ct = evalContact(state, 'FR21_NC', true, false, false);
    var fr22Ct = evalContact(state, 'FR22_NC', true, false, false);
    var fr24Ct = evalContact(state, 'FR24_NC', true, false, false);
    var fr21Open = !fr21Ct.closed;
    var fr22Open = !fr22Ct.closed;
    var fr24Open = !fr24Ct.closed;
    var fa26Ct = evalContact(state, 'FA26_NC', true, false, false);
    var fa27Ct = evalContact(state, 'FA27_NC', true, false, false);
    var km21CoilOpen = isOpen(state, 'KM21_COIL');
    var km22CoilOpen = isOpen(state, 'KM22_COIL');
    var km24CoilOpen = isOpen(state, 'KM24_COIL');
    var km26MainCt = evalContact(state, 'KM26_MAIN_U', false, true, true);
    var km26MainU = km26MainCt.mode === 'open' || (km26MainCt.mode === 'high_r' && km26MainCt.opened);
    var fp21Open = isOpen(state, 'FP21_SW');
    var evapRev2 = isOpen(state, 'HVAC_EVAP_REV2');
    var condRev2 = isOpen(state, 'HVAC_COND_REV2');
    var evap2DirtyMode = (getFault(state, 'HVAC_EVAP2_DIRTY') || {}).type || 'normal';
    var lp3Mode = (getFault(state, 'HVAC_LP3_LEAK') || {}).type || 'normal';
    var hp3Mode = (getFault(state, 'HVAC_HP3_DIRTY') || {}).type || 'normal';
    var filter3Mode = (getFault(state, 'HVAC_FILTER3_CLOG') || {}).type || 'normal';
    var lp4Mode = (getFault(state, 'HVAC_LP4_LEAK') || {}).type || 'normal';
    var hp4Mode = (getFault(state, 'HVAC_HP4_DIRTY') || {}).type || 'normal';
    var filter4Mode = (getFault(state, 'HVAC_FILTER4_CLOG') || {}).type || 'normal';
    var hp4SwOpen = isOpen(state, 'HVAC_HP4_SW');
    var ft23Open = isOpen(state, 'HVAC_FT23_OT');
    var ft24Open = isOpen(state, 'HVAC_FT24_OT');

    var km21NcCt = evalContact(state, 'KM21_NC', true, false, false);
    var km22NcCt = evalContact(state, 'KM22_NC', true, false, false);
    var km22NoCt = evalContact(state, 'KM22_NO', false, true, false);
    var km24NoCt = evalContact(state, 'KM24_NO', false, true, false);
    var km24NcCt = evalContact(state, 'KM24_NC', true, false, false);
    var km21NoCt = evalContact(state, 'KM21_NO', false, true, false);
    var ka21AuxCt = evalContact(state, 'KA21_AUX', true, false, false);
    var ka22AuxCt = evalContact(state, 'KA22_AUX', true, false, false);
    var ka23AuxCt = evalContact(state, 'KA23_AUX', true, false, false);
    var ka24AuxCt = evalContact(state, 'KA24_AUX', true, false, false);

    var km22CoilOn = !!(hvacCtrlAlive && cmd.ventStrong2 && !fr22Open && km21NcCt.closed && !km22CoilOpen);
    var km21CoilOn = !!(hvacCtrlAlive && cmd.ventWeak2 && (!km22CoilOn || km22NcCt.welded) && !fr21Open && km22NcCt.closed && !km21CoilOpen);
    var km22MainCt = evalContact(state, 'KM22_MAIN', false, km22CoilOn, true);
    var km21MainCt = evalContact(state, 'KM21_MAIN', false, km21CoilOn, true);
    var m22Strong = !!(q21On && km22MainCt.closed);
    var m21Weak = !!(q21On && km21MainCt.closed);
    var m21Running = m21Weak || m22Strong;
    var km24CoilOn = !!(hvacCtrlAlive && (km22CoilOn || km22NoCt.welded) && km22NoCt.closed && cmd.cond2 && !fr24Open && !km24CoilOpen);
    var km24MainCt = evalContact(state, 'KM24_MAIN', false, km24CoilOn, true);
    var m24Running = !!(q21On && km24MainCt.closed);

    var u2Want1 = !!(cmd.comp21 && q21On && (m24Running || km24NoCt.welded) && km24NoCt.closed && fa26Ct.closed && ka21AuxCt.closed);
    var u2Want2 = !!(cmd.comp22 && q21On && (m24Running || km24NoCt.welded) && km24NoCt.closed && fa27Ct.closed && ka22AuxCt.closed);
    var u2EnvHp1 = u2Want1 && envCoolHpTrip;
    var u2EnvHp2 = u2Want2 && envCoolHpTrip;
    var u2EnvLp1 = envStaticLpTrip || (u2Want1 && envCoolLpTrip);
    var u2EnvLp2 = envStaticLpTrip || (u2Want2 && envCoolLpTrip);

    var sys3Eval = evalRefrigSys(lp3Mode, hp3Mode, filter3Mode, evap2DirtyMode, condRev2 && m24Running, evapRev2 && m21Running, u2Want1, fp21Open, 0, 0);
    var sys4Eval = evalRefrigSys(lp4Mode, hp4Mode, filter4Mode, evap2DirtyMode, condRev2 && m24Running, evapRev2 && m21Running, u2Want2, hp4SwOpen, -0.02, 0.01);
    var fp21Tripped = sys3Eval.tripped;
    var fp22Tripped = sys4Eval.tripped;
    var lp3Leak = lp3Mode === 'open';
    var hp3Dirty = hp3Mode === 'open';
    var filter3Clog = filter3Mode === 'open';
    var lp4Leak = lp4Mode === 'open';
    var ft23RevOt = !!(m21Running && cmd.heat21 && (evapRev2 || evap2DirtyMode === 'open'));
    var ft24RevOt = !!(m21Running && cmd.heat22 && (evapRev2 || evap2DirtyMode === 'open'));
    var ft23EffOpen = ft23Open || ft23RevOt;
    var ft24EffOpen = ft24Open || ft24RevOt;

    var comp21Fault = false;
    var comp21Current = 0;

    if (km21CoilOpen) { addAlarm('warn', 'KM21 线圈故障 → HL3 亮橙灯！', '2号机组弱风接触器 KM21 线圈断路/烧毁。', '7C', '断电 Ω 档测 KM21 线圈并更换。'); addAffected('KM21', '弱风2接触器', '线圈故障(HL3橙)', 'warn'); }
    if (km22CoilOpen) { addAlarm('warn', 'KM22 线圈故障 → HL3 亮橙灯！', '2号机组强风接触器 KM22 线圈断路/烧毁。', '7C', '断电 Ω 档测 KM22 线圈并更换。'); addAffected('KM22', '强风2接触器', '线圈故障(HL3橙)', 'warn'); }

    if (fr21Open || fr22Open || fr24Open || !fa26Ct.closed || !fa27Ct.closed || km24CoilOpen || fp21Open || lp3Leak || hp3Dirty || filter3Clog || lp4Leak || hp4SwOpen || hp4Mode === 'open' || filter4Mode === 'open' || evap2DirtyMode === 'open' || evapRev2 || condRev2 || (u2Want1 && (sys3Eval.hpTrip || sys3Eval.lpTrip)) || (u2Want2 && (sys4Eval.hpTrip || sys4Eval.lpTrip)) || km26MainU || ft23EffOpen || ft24EffOpen) {
      hvacFault = true;
    }

    // 统一上报 空调7大故障 (制冷剂充注/过滤器半堵/冷凝·蒸发三档灰尘/风机反转)
    function reportSysFaults(unitNo, sysNo, ev, zone) {
      var lbl = '系统' + sysNo;
      if (ev.chargeMode === 'undercharge') {
        addAlarm('warn', lbl + ' 制冷剂充注不足 (加少)', '高低压均偏低（HP=' + ev.hp.toFixed(2) + 'MPa, LP=' + ev.lp.toFixed(2) + 'MPa），压缩机电流偏小(' + ev.currentA.toFixed(1) + 'A)，制冷能力下降' + (ev.lpTrip ? '并触发 LP 低压保护！' : '。'), zone, '检漏后按铭牌标准定量补充制冷剂。');
        addAffected('S' + sysNo + '冷媒', lbl + '制冷剂', '充注不足(偏低)', 'warn');
      } else if (ev.chargeMode === 'overcharge') {
        addAlarm(ev.hpTrip ? 'danger' : 'warn', lbl + ' 制冷剂充注过量 (加多)', '高压与电流显著升高（HP=' + ev.hp.toFixed(2) + 'MPa, 电流 ' + ev.currentA.toFixed(1) + 'A）' + (ev.hpTrip ? '，触发 HP 高压保护跳闸！' : '，高温环境易跳 HP。'), zone, '回收多余制冷剂至铭牌额定充注量。');
        addAffected('S' + sysNo + '冷媒', lbl + '制冷剂', '充注过量(' + ev.hp.toFixed(2) + 'MPa)', ev.hpTrip ? 'danger' : 'warn');
      }
      if (ev.halfClog) {
        addAlarm('warn', lbl + ' 干燥过滤器半堵塞', '节流压降增大：高压略升(' + ev.hp.toFixed(2) + 'MPa)、低压偏低(' + ev.lp.toFixed(2) + 'MPa)，前后温差增大/结露，暂未立即停机。', zone, '检测过滤器前后温差并择机更换干燥过滤器。');
        addAffected('F' + sysNo, '干燥过滤器' + sysNo, '半堵塞(未停机)', 'warn');
      }
      if (sysNo === 2 || sysNo === 4) {
        var tpTxt = sysNo === 2 ? '287=110V、289=0V' : '487=110V、489=0V';
        if (ev.dirty) {
          addAlarm('danger', '冷凝器' + sysNo + '脏堵 / 高压保护 HP' + sysNo + ' 动作！', lbl + '散热不良高压飙升至 ' + ev.hp.toFixed(2) + 'MPa（KLD-29 HP保护: 2.9±0.1MPa断开 / 2.4±0.15MPa接通），HP' + sysNo + ' 断开保护压缩机。', zone, '测 ' + tpTxt + '，清洗冷凝器' + sysNo + '翅片并核查冷凝风机转向与风量。');
          addAffected('HP' + sysNo, lbl + '高压开关', '动作(' + ev.hp.toFixed(2) + 'MPa)', 'danger');
        }
        if (ev.clogged) {
          addAlarm('warn', lbl + '干燥过滤器 / 毛细管冰堵脏堵', lbl + '节流受阻致高压偏高(' + ev.hp.toFixed(2) + 'MPa)且低压骤降(' + ev.lp.toFixed(2) + 'MPa)，触发 LP' + sysNo + '(0.19±0.05MPa) 停机。', zone, '测 ' + tpTxt + '，检查干燥过滤器' + sysNo + '前后温差，必要时抽真空更换。');
          addAffected('Filter' + sysNo, '干燥过滤器' + sysNo, '堵塞(' + ev.lp.toFixed(2) + 'MPa)', 'warn');
        }
      }
      if (ev.condDust === 'dust_light') {
        addAlarm('info', '冷凝器' + sysNo + ' 表面轻微灰尘', '散热效率略降：高压略升至 ' + ev.hp.toFixed(2) + 'MPa、压缩机电流微升至 ' + ev.currentA.toFixed(1) + 'A（约+8%）。', zone, '定期吹扫冲洗冷凝器翅片。');
        addAffected('C' + sysNo, '冷凝器' + sysNo, '轻微灰尘(+8%电流)', 'info');
      } else if (ev.condDust === 'dust_mid') {
        addAlarm(ev.hpTrip ? 'danger' : 'warn', '冷凝器' + sysNo + ' 表面中度灰尘', '散热明显恶化：高压升至 ' + ev.hp.toFixed(2) + 'MPa、压缩机电流升至 ' + ev.currentA.toFixed(1) + 'A（约+18%）' + (ev.hpTrip ? '，已触发 HP 保护！' : '，需尽快清洗。'), zone, '停机清洗冷凝器翅片，防止进一步恶化跳 HP。');
        addAffected('C' + sysNo, '冷凝器' + sysNo, '中度灰尘(+18%电流)', ev.hpTrip ? 'danger' : 'warn');
      }
    }
    reportSysFaults(1, 1, sys1Eval, '制冷1');
    reportSysFaults(1, 2, sys2Eval, '制冷1');
    reportSysFaults(2, 3, sys3Eval, '制冷2');
    reportSysFaults(2, 4, sys4Eval, '制冷2');
    [['蒸发器1', evap1DirtyMode, sys1Eval, '制冷1', 'E1'], ['蒸发器2', evap2DirtyMode, sys3Eval, '制冷2', 'E2']].forEach(function (it) {
      if (it[1] === 'dust_light') addAlarm('info', it[0] + ' 表面轻微灰尘', '换热略降：低压略降至 ' + it[2].lp.toFixed(2) + 'MPa，电流微降至 ' + it[2].currentA.toFixed(1) + 'A。', it[3], '定期清理回风滤网与蒸发器翅片。');
      else if (it[1] === 'dust_mid') { addAlarm('warn', it[0] + ' 表面中度灰尘（结霜风险）', '风量下降：低压偏低至 ' + it[2].lp.toFixed(2) + 'MPa，翅片易结霜' + (it[2].lpTrip ? '并触发 LP 保护！' : '。'), it[3], '立即清洁回风滤网及蒸发器翅片。'); addAffected(it[4], it[0], '中度灰尘(易结霜)', 'warn'); }
      else if (it[1] === 'open') { addAlarm('danger', it[0] + ' 重度灰尘全堵！', '风量严重受阻：制冷低压骤降至 ' + it[2].lp.toFixed(2) + 'MPa 触发 LP 保护；制暖易触发预热器 70±5℃ 超温保护！', it[3], '彻底清洗蒸发器翅片与滤网。'); addAffected(it[4], it[0], '重度全堵(跳LP)', 'danger'); }
    });
    if (condRev1) { addAlarm('danger', '1号机组冷凝风机 M14 反转！', '热风回流散热失效，系统1/2高压飙升至 ≥' + sys1Eval.hp.toFixed(2) + 'MPa、电流飙升，触发 HP1/HP2 保护停机！', '制冷1', '停电调换 M14 三相电源任意两相相序。'); addAffected('M14', '冷凝风机14', '反转(跳HP)', 'danger'); }
    if (evapRev1) { addAlarm('danger', '1号机组蒸发风机 M11/M12 反转！', '送风量骤降：制冷低压骤降至 ' + sys1Eval.lp.toFixed(2) + 'MPa 结霜跳 LP1/LP2；制暖触发预热器 70±5℃ 超温保护！', '制冷1', '停电调换 M11/M12 三相电源任意两相相序。'); addAffected('M11/M12', '蒸发风机1', '反转(跳LP/超温)', 'danger'); }
    if (condRev2) { addAlarm('danger', '2号机组冷凝风机 M24 反转！', '热风回流散热失效，系统3/4高压飙升至 ≥' + sys3Eval.hp.toFixed(2) + 'MPa，触发 HP3/HP4 保护停机！', '制冷2', '停电调换 M24 三相电源任意两相相序。'); addAffected('M24', '冷凝风机24', '反转(跳HP)', 'danger'); }
    if (evapRev2) { addAlarm('danger', '2号机组蒸发风机 M21/M22 反转！', '送风量骤降：制冷低压骤降跳 LP3/LP4；制暖触发预热器 70±5℃ 超温保护！', '制冷2', '停电调换 M21/M22 三相电源任意两相相序。'); addAffected('M21/M22', '蒸发风机2', '反转(跳LP/超温)', 'danger'); }

    // 统一上报 PLC1 梯形图 KM/FR/FA/KA 辅助触点与机组主触头故障
    [
      ['FR11_NC', 'FR11热继', fr11Ct], ['FR12_NC', 'FR12热继', fr12Ct], ['FR14_NC', 'FR14热继', fr14Ct],
      ['FR21_NC', 'FR21热继', fr21Ct], ['FR22_NC', 'FR22热继', fr22Ct], ['FR24_NC', 'FR24热继', fr24Ct],
      ['FA16_NC', 'FA16热继', fa16Ct], ['FA17_NC', 'FA17热继', fa17Ct], ['FA26_NC', 'FA26热继', fa26Ct], ['FA27_NC', 'FA27热继', fa27Ct],
      ['KM11_NC', 'KM11常闭互锁', km11NcCt], ['KM12_NC', 'KM12常闭互锁', km12NcCt], ['KM12_NO', 'KM12常开联锁', km12NoCt],
      ['KM14_NO', 'KM14常开联锁', km14NoCt], ['KM14_NC', 'KM14常闭互锁', km14NcCt], ['KM11_NO', 'KM11常开联锁', km11NoCt],
      ['KM21_NC', 'KM21常闭互锁', km21NcCt], ['KM22_NC', 'KM22常闭互锁', km22NcCt], ['KM22_NO', 'KM22常开联锁', km22NoCt],
      ['KM24_NO', 'KM24常开联锁', km24NoCt], ['KM24_NC', 'KM24常闭互锁', km24NcCt], ['KM21_NO', 'KM21常开联锁', km21NoCt],
      ['KA8_AUX', 'KA8辅助', ka8AuxCt], ['KA9_AUX', 'KA9辅助', ka9AuxCt],
      ['KA11_AUX', 'KA11锁存辅助', ka11AuxCt], ['KA12_AUX', 'KA12锁存辅助', ka12AuxCt], ['KA13_AUX', 'KA13锁存辅助', ka13AuxCt], ['KA14_AUX', 'KA14锁存辅助', ka14AuxCt],
      ['KA21_AUX', 'KA21锁存辅助', ka21AuxCt], ['KA22_AUX', 'KA22锁存辅助', ka22AuxCt], ['KA23_AUX', 'KA23锁存辅助', ka23AuxCt], ['KA24_AUX', 'KA24锁存辅助', ka24AuxCt],
      ['KM11_MAIN', 'KM11主触头', km11MainCt], ['KM12_MAIN', 'KM12主触头', km12MainCt], ['KM14_MAIN', 'KM14主触头', km14MainCt],
      ['KM21_MAIN', 'KM21主触头', km21MainCt], ['KM22_MAIN', 'KM22主触头', km22MainCt], ['KM24_MAIN', 'KM24主触头', km24MainCt]
    ].forEach(function (it) {
      var ct = it[2];
      if (ct.mode === 'normal') return;
      if (it[0].indexOf('FR') === 0 && ct.mode === 'open') return; // FR open 已有专门报警
      var mt = faultModeText(ct.mode, ct.r);
      var isThermal = !!ct.thermalTrip;
      addAlarm(ct.mode === 'high_r' && !ct.opened ? 'warn' : 'danger', it[1] + (isThermal ? ' 保护动作：' : ' 故障：') + mt, it[1] + '处于' + mt + '状态' + (isThermal ? '（FR/FA热保护已动作切断控制回路）' : '') + '。', '7C', isThermal ? '排查电机绕组温度、过流负载、三相电压/电流不平衡及缺相原因，复位热保护器。' : ('断电排查 ' + it[0] + ' 触点通断与粘连情况。'));
      addAffected(it[0], it[1], mt, ct.mode === 'high_r' && !ct.opened ? 'warn' : 'danger');
    });

    if (u1EnvHp1 || u1EnvHp2 || u2EnvHp1 || u2EnvHp2) {
      addAlarm('danger', '车外高温 ' + ambT + '℃ → 双空调顶高压保护 HP 动作！', '车顶冷凝器室外散热恶化，高压升至 ' + runHpBase.toFixed(2) + ' MPa（≥ KLD-29 保护值 2.9±0.1 MPa 断开 / 2.4±0.15 MPa 接通），HP1~HP4 动作切断压缩机！', '双空调顶', '改善散热/喷淋降温，或待室外温度回落后高压降至 2.4±0.15 MPa 自动恢复。');
      addAffected('HP1~HP4', '双空调顶高压开关', '动作(' + runHpBase.toFixed(2) + 'MPa)', 'danger');
    } else if ((u1Want1 || u1Want2 || u2Want1 || u2Want2) && (envStaticLpTrip || envCoolLpTrip)) {
      var lpVal = envStaticLpTrip ? staticP : runLpBase;
      addAlarm('danger', '车外低温 ' + ambT + '℃ → 双空调顶低压保护 LP 动作！', '车外低温导致制冷系统压力跌至 ' + lpVal.toFixed(2) + ' MPa（≤ KLD-29 保护值 0.19±0.05 MPa 断开 / 0.32±0.05 MPa 接通），LP1~LP4 动作闭锁压缩机！', '双空调顶', '严寒环境禁止强制制冷（试冷）；待室外温度回升、压力升至 0.32±0.05 MPa 后接通。');
      addAffected('LP1~LP4', '双空调顶低压开关', '动作(' + lpVal.toFixed(2) + 'MPa)', 'danger');
    } else if (envStaticLpTrip) {
      addAlarm('info', '车外严寒 ' + ambT + '℃（双空调顶静态低压 ' + staticP.toFixed(2) + ' MPa）', '车顶冷凝器低温下静态平衡压力低于 0.19±0.05 MPa，LP1~LP4 常开保护已断开防止冷机启动；制暖/预热工况不受影响。', '双空调顶', '冬季正常运行制暖即可，无需排查缺氟。');
    }

    if (fr21Open) {
      var fr21Txt = fr21Ct.thermalTrip ? faultModeText(fr21Ct.thermalTrip) : '断开';
      addAlarm('danger', '通风机2热继电器 FR21 ' + fr21Txt + ' (报509)', '机组2蒸发风机停转并电气联锁切断整台机组2。', '8C', '排查 FR21 热保护原因与 564→KM21。');
      addAffected('FR21', '通风机2热继电器', fr21Txt, 'danger');
    }
    if (fr22Open && cmd.ventStrong2) {
      var fr22Txt = fr22Ct.thermalTrip ? faultModeText(fr22Ct.thermalTrip) : '断开';
      addAlarm('danger', '通风机2强风热继电器 FR22 ' + fr22Txt + ' (报511)', '机组2强风 KM22 断开，联锁闭锁冷凝风机 M24 及压缩机 M26/M27！', '8C', '查 FR22 热保护原因及 565→KM22 回路。');
      addAffected('FR22', '强风2热继电器', fr22Txt, 'danger');
    }
    if ((fr24Open || km24CoilOpen) && m21Running && cmd.cond2) {
      var fr24Txt = fr24Ct.thermalTrip ? faultModeText(fr24Ct.thermalTrip) : '断开';
      addAlarm('danger', '机组2冷凝风机故障 (' + (fr24Open ? 'FR24 ' + fr24Txt + '/报531' : 'KM24线圈断路') + ')', '冷凝风机24(4.3A)停转，电气联锁闭锁压缩机2-1/2-2！', '8C', '排查 566→FR24→KM24 回路。');
      addAffected(fr24Open ? 'FR24' : 'KM24', '冷凝风机24保护', fr24Open ? fr24Txt : '线圈断路', 'danger');
    }
    if (fp21Open && m24Running && cmd.comp21) {
      addAlarm('warn', '压缩机2-1压力开关 FP21 断开', '387→389 断开闭锁 KM26，压缩机2-1无法启动。', '7A', '排查 FP21 压力开关与冷媒压力。');
      addAffected('FP21', '压力开关FP21', '断开闭锁M26', 'warn');
    }
    if (lp3Leak) {
      addAlarm('danger', '系统3冷媒泄漏 / 低压保护 LP3 动作！', '2号机组系统3低压跌至 0.14MPa（KLD-29 LP保护: 0.19±0.05MPa断开 / 0.32±0.05MPa接通），LP3(FP21) 断开切断 KM26。', '制冷2', '测 387=110V、389=0V，查漏补氟。');
      addAffected('LP3', '系统3低压开关', '动作(0.14MPa)', 'danger');
    }
    if (hp3Dirty) {
      addAlarm('danger', '冷凝器3脏堵 / 高压保护 HP3 动作！', '2号机组冷凝器3散热不良高压飙升至 3.02MPa（KLD-29 HP保护: 2.9±0.1MPa断开 / 2.4±0.15MPa接通），HP3(FP21) 断开保护压缩机。', '制冷2', '测 387=110V、389=0V，清洗冷凝器3翅片并核查 M24 冷凝风机风量。');
      addAffected('HP3', '系统3高压开关', '动作(3.02MPa)', 'danger');
    }
    if (filter3Clog) {
      addAlarm('warn', '系统3干燥过滤器 / 毛细管冰堵脏堵', '2号机组节流受阻致高压偏高(2.55MPa)且低压骤降(0.13MPa)，触发 LP3(0.19±0.05MPa) 停机。', '制冷2', '检查干燥过滤器3前后温差，必要时抽真空更换。');
      addAffected('Filter3', '干燥过滤器3', '堵塞(0.13MPa)', 'warn');
    }
    if (lp4Leak) {
      addAlarm('danger', '系统4冷媒泄漏 / 低压保护 LP4 动作', '2号机组系统4低压跌至 0.14MPa（LP: 0.19±0.05MPa断开），LP4(FP22) 断开切断压缩机2-2 KM27。', '制冷2', '测 487=110V、489=0V，查漏保压修复。');
      addAffected('LP4', '系统4低压开关', '动作(0.14MPa)', 'danger');
    }
    if (hp4SwOpen) {
      addAlarm('warn', '系统4高压开关 HP4(FP22) 误断开', '2号机组系统4压力正常但 HP4 开关触点开路，闭锁压缩机2-2 KM27。', '7A', '断电 Ω 档测 487↔489 为 OL，更换压力开关。');
      addAffected('HP4', '系统4高压开关', '触点开路', 'warn');
    }
    if (ft23EffOpen && m21Running && cmd.heat21) {
      addAlarm('warn', '预热器2-1超温保护 FT23 动作 (70±5℃)', (ft23RevOt ? '因蒸发风机反转或蒸发器全堵导致风道积热超 70±5℃，' : '') + '67→68 断开停止 DR21 加热。', '7A', '检查预热器2-1风道、风机转向与 FT23(70±5℃)。');
      addAffected('FT23', '超温保护FT23', '超温70±5℃断', 'warn');
    }
    if (ft24EffOpen && m21Running && cmd.heat22) {
      addAlarm('warn', '预热器2-2超温保护 FT24 动作 (70±5℃)', (ft24RevOt ? '因蒸发风机反转或蒸发器全堵导致风道积热超 70±5℃，' : '') + '47→48 断开停止 DR22 加热。', '7A', '检查预热器2-2风道、风机转向与 FT24(70±5℃)。');
      addAffected('FT24', '超温保护FT24', '超温70±5℃断', 'warn');
    }

    if (cmd.comp21 && q21On && m24Running && !fp21Tripped) {
      var missing21 = km26MainU || isOpen(state, 'U26');
      if (missing21) {
        comp21Fault = true;
        comp21Current = ratedCompA * 1.732;
        addAlarm('danger', '压缩机2-1 缺相过载！FA26 跳闸 (' + (km26MainU ? 'KM26 U相主触点烧蚀' : '压缩机缺相(甩线)') + ')', '压缩机 M26 三相电源缺相（当前电流升至 ' + comp21Current.toFixed(1) + 'A，超 KLD-29 热继 13.2A 整定值），热继电器 FA26 积分发热跳闸切断 KM26！', '4C', '断电测 Q21/KM26 上下口及 M26 三相绕组与 U26 通断。');
        addAffected('M26', '压缩机2-1', '缺相跳闸(' + comp21Current.toFixed(1) + 'A)', 'danger');
        addAffected('FA26', '热继电器FA26', '过载动作', 'danger');
      } else {
        comp21Current = sys3Eval.currentA;
      }
    }

    var km17MainCt = evalContact(state, 'KM17_MAIN', false, !!(u1Want2 && !fp12Tripped && !isOpen(state, 'U17')), true);
    var km27MainCt = evalContact(state, 'KM27_MAIN', false, !!(u2Want2 && !fp22Tripped && !isOpen(state, 'U27')), true);
    var km18MainCt = evalContact(state, 'KM18_MAIN', false, !!(hvacCtrlAlive && (m11Weak || km11NoCt.welded) && km11NoCt.closed && (!m14Running || km14NcCt.welded) && km14NcCt.closed && cmd.heat11 && q11On && brOn('Q13') && !ft13EffOpen && ka13AuxCt.closed && !isOpen(state, 'U18')), true);
    var km19MainCt = evalContact(state, 'KM19_MAIN', false, !!(hvacCtrlAlive && (m11Weak || km11NoCt.welded) && km11NoCt.closed && (!m14Running || km14NcCt.welded) && km14NcCt.closed && cmd.heat12 && q11On && brOn('Q14') && !ft14EffOpen && ka14AuxCt.closed && !isOpen(state, 'U19')), true);
    var km28MainCt = evalContact(state, 'KM28_MAIN', false, !!(hvacCtrlAlive && (m21Weak || km21NoCt.welded) && km21NoCt.closed && (!m24Running || km24NcCt.welded) && km24NcCt.closed && cmd.heat21 && q21On && brOn('Q23') && !ft23EffOpen && ka23AuxCt.closed && !isOpen(state, 'U28')), true);
    var km29MainCt = evalContact(state, 'KM29_MAIN', false, !!(hvacCtrlAlive && (m21Weak || km21NoCt.welded) && km21NoCt.closed && (!m24Running || km24NcCt.welded) && km24NcCt.closed && cmd.heat22 && q21On && brOn('Q24') && !ft24EffOpen && ka24AuxCt.closed && !isOpen(state, 'U29')), true);

    var compStatus = {
      m11: m11Running,
      m11Weak: m11Weak,
      m12Strong: m12Strong,
      m14: m14Running,
      m16: !!(q11On && ((u1Want1 && !fp11Tripped && !comp11Fault) || km16MainCt.welded)),
      m17: !!(q11On && km17MainCt.closed),
      m21: m21Running,
      m21Weak: m21Weak,
      m22Strong: m22Strong,
      m24: m24Running,
      m26: !!(q21On && ((u2Want1 && !fp21Tripped && !comp21Fault) || km26MainCt.welded)),
      m27: !!(q21On && km27MainCt.closed),
      dr11: !!(q11On && brOn('Q13') && km18MainCt.closed),
      dr12: !!(q11On && brOn('Q14') && km19MainCt.closed),
      dr21: !!(q21On && brOn('Q23') && km28MainCt.closed),
      dr22: !!(q21On && brOn('Q24') && km29MainCt.closed),
      q14Pre: !!(q11On && brOn('Q14')),
      q13Pre: !!(q11On && brOn('Q13')),
      q24Pre: !!(q21On && brOn('Q24')),
      q23Pre: !!(q21On && brOn('Q23')),
      dr15: !!(cmd.dr15 && !isOpen(state, '+615') && !isOpen(state, '-615')),
      dr16: !!(cmd.dr16 && !isOpen(state, '+616') && !isOpen(state, '-616'))
    };

    // 客室电热 DR15 / DR16 加热片故障 + KM8/KM9/KA8/KA9 触头控制
    var dr15Open = isOpen(state, 'DR15_OPEN');
    var dr15Insul = isOpen(state, 'DR15_INSUL');
    var dr16Open = isOpen(state, 'DR16_OPEN');
    var dr16Insul = isOpen(state, 'DR16_INSUL');
    var km8CoilOk = !!(cmd.dr15 && km12NcCt.closed && ka8AuxCt.closed);
    var km9CoilOk = !!(cmd.dr16 && km22NcCt.closed && ka9AuxCt.closed);
    var km8MainCt = evalContact(state, 'KM8_MAIN', false, km8CoilOk, true);
    var km9MainCt = evalContact(state, 'KM9_MAIN', false, km9CoilOk, true);
    var dr15EnergizedRaw = !!(q15On && km8MainCt.closed && !isOpen(state, '+615') && !isOpen(state, '-615'));
    var dr16EnergizedRaw = !!(q16On && km9MainCt.closed && !isOpen(state, '+616') && !isOpen(state, '-616'));
    [['KM8_MAIN', 'KM8主触头', km8MainCt], ['KM9_MAIN', 'KM9主触头', km9MainCt], ['KM17_MAIN', 'KM17主触头', km17MainCt], ['KM27_MAIN', 'KM27主触头', km27MainCt], ['KM18_MAIN', 'KM18主触头', km18MainCt], ['KM19_MAIN', 'KM19主触头', km19MainCt], ['KM28_MAIN', 'KM28主触头', km28MainCt], ['KM29_MAIN', 'KM29主触头', km29MainCt]].forEach(function (it) {
      if (it[2].mode !== 'normal') {
        var mt = it[2].mode === 'open' ? '断路/甩线' : (it[2].mode === 'high_r' ? '虚接(' + it[2].r + 'Ω)' : '短路/粘连');
        addAlarm(it[2].mode === 'high_r' && !it[2].opened ? 'warn' : 'danger', it[1] + ' 故障：' + mt, it[1] + '处于' + mt + '状态。', '4B', '断电排查 ' + it[0] + ' 触头。');
        addAffected(it[0], it[1], mt, 'danger');
      }
    });
    compStatus.dr15 = dr15EnergizedRaw && !dr15Open;
    compStatus.dr16 = dr16EnergizedRaw && !dr16Open;
    var dr15InsulActive = !!(dr15Insul && dr15EnergizedRaw);
    var dr16InsulActive = !!(dr16Insul && dr16EnergizedRaw);
    if (dr15Open) {
      addAlarm('warn', '客室电热I DR15 加热片烧坏 / Tf150℃ 熔断', 'LT DC600V 225W 加热片或角部 Tf 150℃(RH-R DC600V 1A)热熔断器开路，制暖工况下不发热、电流归零。', '2C', '断电测 DR15 加热片两端电阻（烧断/熔断为 OL），更换对应加热片或 Tf150℃ 熔断器。');
      addAffected('DR15', '客室电热I', '烧坏/熔断不热', 'warn');
    }
    if (dr16Open) {
      addAlarm('warn', '客室电热II DR16 加热片烧坏 / Tf150℃ 熔断', 'LT DC600V 225W 加热片或角部 Tf 150℃(RH-R DC600V 1A)热熔断器开路，制暖工况下不发热、电流归零。', '3C', '断电测 DR16 加热片两端电阻，更换故障加热片或熔断器。');
      addAffected('DR16', '客室电热II', '烧坏/熔断不热', 'warn');
    }
    if (dr15InsulActive) {
      leakCurrentMa = Math.max(leakCurrentMa, 135);
      insulRawFault = true;
      insulFault = !isOpen(state, '200');
      v600PosToPE = Math.min(v600PosToPE, 38);
      v600NegToPE = -(dc600BusV - 38);
      addAlarm('danger', '客室电热I DR15 加热片绝缘不良 → DC600V 漏电！', 'KM8 闭合投入制暖时，DR15 加热片对车体绝缘降至 ~0.02MΩ，JK8 漏电流 ' + leakCurrentMa.toFixed(1) + 'mA（超 JYJC 100mA 阈值），HL5 红灯报警！', '2C', '试断开 Q15(32A) 空开：若 HL5 熄灭且漏流恢复 <10mA，即可锁定 DR15 加热片绝缘击穿/受潮。');
      addAffected('DR15', '客室电热I', '绝缘漏电(HL5亮)', 'danger');
      addAffected('JYJC', 'DC600V绝缘检测', '报警(HL5亮)', 'danger');
    } else if (dr15Insul) {
      addAlarm('info', 'DR15 加热片绝缘故障已隔离', '当前 Q15/KM8 处于断开状态，DR15 未带 DC600V，绝缘报警已消除；再次投入制暖将触发 HL5。', '2C', '断电测 +615 对 PE 绝缘电阻（故障片 <0.05MΩ），更换受损加热片。');
    }
    if (dr16InsulActive) {
      leakCurrentMa = Math.max(leakCurrentMa, 135);
      insulRawFault = true;
      insulFault = !isOpen(state, '200');
      v600PosToPE = Math.min(v600PosToPE, 38);
      v600NegToPE = -(dc600BusV - 38);
      addAlarm('danger', '客室电热II DR16 加热片绝缘不良 → DC600V 漏电！', 'KM9 闭合投入制暖时，DR16 加热片对车体绝缘降至 ~0.02MΩ，JK8 漏电流 ' + leakCurrentMa.toFixed(1) + 'mA（超 JYJC 100mA 阈值），HL5 红灯报警！', '3C', '试断开 Q16(32A) 空开：若 HL5 熄灭且漏流恢复 <10mA，即可锁定 DR16 加热片绝缘击穿/受潮。');
      addAffected('DR16', '客室电热II', '绝缘漏电(HL5亮)', 'danger');
      addAffected('JYJC', 'DC600V绝缘检测', '报警(HL5亮)', 'danger');
    } else if (dr16Insul) {
      addAlarm('info', 'DR16 加热片绝缘故障已隔离', '当前 Q16/KM9 处于断开状态，DR16 未带 DC600V，绝缘报警已消除；再次投入制暖将触发 HL5。', '3C', '断电测 +616 对 PE 绝缘电阻（故障片 <0.05MΩ），更换受损加热片。');
    }
    var heaters = {
      dr15: { running: compStatus.dr15, openFault: dr15Open, insulFault: dr15Insul, insulActive: dr15InsulActive, currentA: compStatus.dr15 ? 15.0 : 0, insulMOhm: dr15Insul ? 0.02 : 50 },
      dr16: { running: compStatus.dr16, openFault: dr16Open, insulFault: dr16Insul, insulActive: dr16InsulActive, currentA: compStatus.dr16 ? 15.0 : 0, insulMOhm: dr16Insul ? 0.02 : 50 }
    };

    // 制冷循环实时物理参数 (KLD-29 1号机组: 系统1 / 系统2，耦合车外环境温度 + 7大故障)
    var activeCoolCount = (compStatus.m16 ? 1 : 0) + (compStatus.m17 ? 1 : 0);
    var activeHeatCount = (compStatus.dr11 ? 1 : 0) + (compStatus.dr12 ? 1 : 0);
    var supplyTempC = ctrl.indoorTemp;
    if (m11Running && !evapRev1) {
      if (activeCoolCount === 2) supplyTempC = ctrl.indoorTemp - 10.5 * ((sys1Eval.capMult + sys2Eval.capMult) / 2);
      else if (activeCoolCount === 1) supplyTempC = ctrl.indoorTemp - 5.5 * (compStatus.m16 ? sys1Eval.capMult : sys2Eval.capMult);
      else if (activeHeatCount === 2) supplyTempC = ctrl.indoorTemp + 13.0;
      else if (activeHeatCount === 1) supplyTempC = ctrl.indoorTemp + 6.8;
    }
    var refrigeration = {
      evapFanSpeed: m11Running ? (cmd.ventStrong1 ? 2 : 1) : 0,
      condFanOn: m14Running,
      evapRev: evapRev1,
      condRev: condRev1,
      evapDust: evap1DirtyMode,
      preheat1On: compStatus.dr11,
      preheat2On: compStatus.dr12,
      ft13Tripped: ft13EffOpen,
      ft14Tripped: ft14EffOpen,
      supplyTempC: supplyTempC,
      ambientTemp: ambT,
      staticPressureMPa: staticP,
      ratedCompA: ratedCompA,
      envHpTrip: !!(u1EnvHp1 || u1EnvHp2),
      envLpTrip: !!(u1EnvLp1 || u1EnvLp2),
      sys1: {
        running: compStatus.m16,
        hpMPa: sys1Eval.hp,
        lpMPa: sys1Eval.lp,
        currentA: sys1Eval.currentA,
        hpSwitchClosed: !sys1Eval.hpTrip,
        lpSwitchClosed: !sys1Eval.lpTrip,
        clogged: sys1Eval.clogged,
        halfClog: sys1Eval.halfClog,
        leaked: sys1Eval.leaked,
        dirty: sys1Eval.dirty,
        chargeMode: sys1Eval.chargeMode,
        filterMode: sys1Eval.filterMode,
        condDust: sys1Eval.condDust
      },
      sys2: {
        running: compStatus.m17,
        hpMPa: sys2Eval.hp,
        lpMPa: sys2Eval.lp,
        currentA: sys2Eval.currentA,
        hpSwitchClosed: !sys2Eval.hpTrip,
        lpSwitchClosed: !sys2Eval.lpTrip,
        clogged: sys2Eval.clogged,
        halfClog: sys2Eval.halfClog,
        leaked: sys2Eval.leaked,
        dirty: sys2Eval.dirty,
        chargeMode: sys2Eval.chargeMode,
        filterMode: sys2Eval.filterMode,
        condDust: sys2Eval.condDust
      }
    };

    // 制冷循环实时物理参数 (KLD-29 2号机组: 系统3 / 系统4，耦合车外环境温度 + 7大故障)
    var activeCoolCount2 = (compStatus.m26 ? 1 : 0) + (compStatus.m27 ? 1 : 0);
    var activeHeatCount2 = (compStatus.dr21 ? 1 : 0) + (compStatus.dr22 ? 1 : 0);
    var supplyTemp2C = ctrl.indoorTemp;
    if (m21Running && !evapRev2) {
      if (activeCoolCount2 === 2) supplyTemp2C = ctrl.indoorTemp - 10.5 * ((sys3Eval.capMult + sys4Eval.capMult) / 2);
      else if (activeCoolCount2 === 1) supplyTemp2C = ctrl.indoorTemp - 5.5 * (compStatus.m26 ? sys3Eval.capMult : sys4Eval.capMult);
      else if (activeHeatCount2 === 2) supplyTemp2C = ctrl.indoorTemp + 13.0;
      else if (activeHeatCount2 === 1) supplyTemp2C = ctrl.indoorTemp + 6.8;
    }
    var refrigeration2 = {
      evapFanSpeed: m21Running ? (cmd.ventStrong2 ? 2 : 1) : 0,
      condFanOn: m24Running,
      evapRev: evapRev2,
      condRev: condRev2,
      evapDust: evap2DirtyMode,
      preheat1On: compStatus.dr21,
      preheat2On: compStatus.dr22,
      ft23Tripped: ft23EffOpen,
      ft24Tripped: ft24EffOpen,
      supplyTempC: supplyTemp2C,
      ambientTemp: ambT,
      staticPressureMPa: staticP,
      ratedCompA: ratedCompA,
      envHpTrip: !!(u2EnvHp1 || u2EnvHp2),
      envLpTrip: !!(u2EnvLp1 || u2EnvLp2),
      sys1: {
        running: compStatus.m26,
        hpMPa: sys3Eval.hp,
        lpMPa: sys3Eval.lp,
        currentA: sys3Eval.currentA,
        hpSwitchClosed: !sys3Eval.hpTrip,
        lpSwitchClosed: !sys3Eval.lpTrip,
        clogged: sys3Eval.clogged,
        halfClog: sys3Eval.halfClog,
        leaked: sys3Eval.leaked,
        dirty: sys3Eval.dirty,
        chargeMode: sys3Eval.chargeMode,
        filterMode: sys3Eval.filterMode,
        condDust: sys3Eval.condDust
      },
      sys2: {
        running: compStatus.m27,
        hpMPa: sys4Eval.hp,
        lpMPa: sys4Eval.lp,
        currentA: sys4Eval.currentA,
        hpSwitchClosed: !sys4Eval.hpTrip,
        lpSwitchClosed: !sys4Eval.lpTrip,
        clogged: sys4Eval.clogged,
        halfClog: sys4Eval.halfClog,
        leaked: sys4Eval.leaked,
        dirty: sys4Eval.dirty,
        chargeMode: sys4Eval.chargeMode,
        filterMode: sys4Eval.filterMode,
        condDust: sys4Eval.condDust
      }
    };

    if (isOpen(state, 'U17') && cmd.comp12) {
      addAlarm('danger', '压缩机1-2 缺相 (甩 U17)', 'M17 缺相运行，热继电器 FA17 保护动作。', '4B', '检查 U17 接线端子。');
      addAffected('M17', '压缩机1-2', '缺相停机', 'danger');
    }
    if (isOpen(state, 'U26') && cmd.comp21 && !comp21Fault) {
      addAlarm('danger', '压缩机2-1 缺相 (甩 U26)', 'M26 缺相运行，热继电器 FA26 保护动作。', '4C', '检查 U26 接线端子。');
      addAffected('M26', '压缩机2-1', '缺相停机', 'danger');
    }

    // 照明 (原图 2E + 用户原图 SA4 触点表: 半灯=3-4(KM6终夜灯)+5-6(KM7应急灯), 全灯=1-2(KM5半夜灯)+3-4+5-6!)
    var km5CoilOn = !!(main113Ok && ctrl111NegOk && sa4.half);
    var km6CoilOn = !!(main113Ok && ctrl111NegOk && sa4.full);
    var km7Energized = !!(main113Ok && ctrl111NegOk && (sa4.emerg || !dc600BusOk));
    var km5MainCt = evalContact(state, 'KM5_MAIN', false, km5CoilOn, true);
    var km6MainCt = evalContact(state, 'KM6_MAIN', false, km6CoilOn, true);
    var km7MainCt = evalContact(state, 'KM7_MAIN', false, km7Energized, true);
    var halfLightOn = load121Ok && brOn('Q9') && km5MainCt.closed && !isOpen(state, '+102') && !isOpen(state, '+101') && !isOpen(state, '-101');
    var fullLightOn = load121Ok && brOn('Q10') && km6MainCt.closed && !isOpen(state, '+104') && !isOpen(state, '+103') && !isOpen(state, '-103');
    [['KM5_MAIN', 'KM5主触头', km5MainCt], ['KM6_MAIN', 'KM6主触头', km6MainCt], ['KM7_MAIN', 'KM7主触头', km7MainCt]].forEach(function (it) {
      if (it[2].mode !== 'normal') {
        var mt = it[2].mode === 'open' ? '断路/甩线' : (it[2].mode === 'high_r' ? '虚接(' + it[2].r + 'Ω)' : '短路/粘连');
        addAlarm(it[2].mode === 'high_r' && !it[2].opened ? 'warn' : 'danger', it[1] + ' 故障：' + mt, it[1] + '处于' + mt + '状态。', '2E', '断电排查 ' + it[0] + ' 主触头。');
        addAffected(it[0], it[1], mt, 'warn');
      }
    });
    if (isOpen(state, '-101') || isOpen(state, '+102')) {
      addAffected('EL_HALF', '半夜灯', '回路断开不亮', 'warn');
    }
    if (isOpen(state, '-103') || isOpen(state, '+103') || isOpen(state, '+104')) {
      addAffected('EL_FULL', '终夜灯', '回路断开不亮', 'warn');
    }
    var dy2InOk = !!(main113Ok && brOn('FU15') && !isOpen(state, 'FU15_FUSE') && !isOpen(state, '+148'));
    var dy2OutOk = !!(dy2InOk && brOn('FU11') && !isOpen(state, 'FU11_FUSE') && !isOpen(state, '+48V1') && !isOpen(state, '-48V'));
    var dy3InOk = !!(main113Ok && brOn('FU24') && !isOpen(state, 'FU24_FUSE') && !isOpen(state, '+158'));
    var dy3OutOk = !!(dy3InOk && brOn('FU25') && !isOpen(state, 'FU25_FUSE') && !isOpen(state, '+48V3') && !isOpen(state, '-48V1'));
    var dcAux = {
      cdqCtrl: cdqCtrlOk,
      nbqCtrl: nbqCtrlOk,
      load121Ok: load121Ok,
      halfLight: halfLightOn,
      fullLight: fullLightOn,
      dy2_48v: dy2OutOk,
      dy3_48v: dy3OutOk,
      inv1: inv1InputOk,
      czPower: czPowerOk,
      pfj: pfjBranchOk,
      boiler: boilerOk,
      heat1: !!(isoSourceOk && q17On && !isOpen(state, 'N31') && !isOpen(state, 'U31')),
      heat2: !!(isoSourceOk && q22On && !isOpen(state, 'N32') && !isOpen(state, 'U32')),
      zwy: !!(load121Ok && brOn('FU12') && !isOpen(state, 'FU12_FUSE') && !isOpen(state, '+116')),
      alarmLight: !!(load121Ok && brOn('FU12') && !isOpen(state, 'FU12_FUSE') && !isOpen(state, '+116')),
      axleRec: !!(bus110PosOk && bus110NegOk && brOn('FU18') && !isOpen(state, 'FU18_FUSE') && !isOpen(state, '+110C')),
      lightCtrlBox: !!(bus110PosOk && bus110NegOk && brOn('FU18') && !isOpen(state, 'FU18_FUSE') && !isOpen(state, '+110C')),
      cctv: !!(load121Ok && brOn('Q89') && !isOpen(state, '+189') && !isOpen(state, '-189')),
      wlan: !!(load121Ok && brOn('Q55') && !isOpen(state, '+160')),
      boilerCtrl: !!(load121Ok && brOn('Q37') && !isOpen(state, '+122')),
      tckz: !!(load121Ok && brOn('Q29') && !isOpen(state, '+129')),
      toiletDisp: !!(load121Ok && brOn('Q45') && !isOpen(state, '+136')),
      washLight: !!(load121Ok && brOn('Q32') && !isOpen(state, '+132')),
      emergReady: !!(main113Ok && ctrl111NegOk && brOn('Q31') && !isOpen(state, '+108')),
      emergLight: !!(main113Ok && ctrl111NegOk && brOn('Q31') && !isOpen(state, '+108') && !isOpen(state, '+131') && km7MainCt.closed),
      maintLight: !!(load121Ok && brOn('Q43') && !isOpen(state, '+143')),
      fhq: !!(bus110PosOk && bus110NegOk && brOn('FU13') && !isOpen(state, 'FU13_FUSE') && brOn('FU14') && !isOpen(state, 'FU14_FUSE') && !isOpen(state, '+115') && !isOpen(state, '-115')),
      sideLight: !!(load121Ok && brOn('Q12') && !isOpen(state, '+117A') && !vd3Open)
    };
    if (ctrl.sb5 && dcAux.lightCtrlBox) {
      events.push('SB5 制动故障声光试验/消音触发');
      addAlarm('info', 'SB5 制动故障声光试验已触发', '照明控制箱 SB5 按钮按下，声光指示灯/蜂鸣器自检中。', '4E', '再次点击 SB5 复位。');
    }
    if (!dy2OutOk && main113Ok) {
      var dy2Reason = !dy2InOk ? 'FU15(3A) 或 +148 断开' : (isOpen(state, '-48V') ? '负线 -48V 断开(负端浮空48V)' : 'FU11(3A) 或 +48V1 断开');
      addAlarm('warn', '尾灯工作电源 DY2 (48V) 失电', dy2Reason + '，+48V1/-48V 无正常输出，尾灯熄灭。', '6E', '先测 +148 对 -111 是否 DC110V，再查 FU11(3A)、+48V1 与 -48V。');
      addAffected('DY2', '尾灯48V电源', '无48V输出', 'warn');
    }
    if (!dy3OutOk && main113Ok) {
      var dy3Reason = !dy3InOk ? 'FU24(3A) 或 +158 断开' : (isOpen(state, '-48V1') ? '负线 -48V1 断开(负端浮空48V)' : 'FU25(3A) 或 +48V3 断开');
      addAlarm('warn', '列尾电源模块 DY3 (48V) 失电', dy3Reason + '，+48V3/-48V1 无正常输出。', '6E', '先测 +158 对 -111 是否 DC110V，再查 FU25(3A)、+48V3 与 -48V1。');
      addAffected('DY3', '列尾48V电源', '无48V输出', 'warn');
    }
    if (!dcAux.zwy && load121Ok) {
      addAffected('ZWY', '轴温报警仪/声光指示', 'FU12/+116失电', 'warn');
    }
    if (!dcAux.toiletDisp && load121Ok) {
      addAffected('CSK', '厕所有无人显示', 'Q45/+136失电', 'warn');
    }
    if (!dcAux.boilerCtrl && load121Ok) {
      addAffected('BOILER_CTRL', '开水炉控制', 'Q37/+122失电', 'warn');
    }
    if (!dcAux.tckz && load121Ok) {
      addAffected('TCKZ', 'TCKZ/集便控制', 'Q29/+129失电', 'warn');
    }
    if (!dcAux.cctv && load121Ok) {
      addAffected('CCTV', '视频监控装置', 'Q89/+189失电', 'warn');
    }
    if (!dcAux.wlan && load121Ok) {
      addAffected('WLAN', '无线局域网控制', 'Q55/+160失电', 'warn');
    }
    if (!dcAux.axleRec && bus110PosOk && bus110NegOk) {
      addAffected('AXLE_REC', '轴报记录仪/照明箱', 'FU18/+110C失电', 'warn');
    }
    if (!dcAux.washLight && load121Ok) {
      addAffected('WASH_LIGHT', '洗脸室灯', 'Q32/+132失电', 'warn');
    }
    if (!dcAux.maintLight && load121Ok) {
      addAffected('MAINT_LIGHT', '检修灯', 'Q43/+143失电', 'warn');
    }
    if (!dcAux.fhq && bus110PosOk && bus110NegOk) {
      addAlarm('warn', '防滑器 FHQ 电源中断', 'FU13/FU14 保险或 +115/-115 电源线断开，铁科院防滑器失电。', '5E', '检查 FU13(3A)、FU14(3A) 及 +115/-115 端子。');
      addAffected('FHQ', '铁科院防滑器', '失电停机', 'warn');
    }
    if (!dcAux.sideLight && load121Ok) {
      addAffected('SIDE_LIGHT', '列车侧灯', 'Q12/+117A失电', 'warn');
    }

    // ==================== 5. 柜面指示灯 HL1~HL6 状态 (改进五: HL1/HL2/HL3 绿·红·橙三色!) ====================
    var hl1Orange = !!(ctrl111Alive && (ka10CoilOpen || ka10AuxCt.mode !== 'normal'));
    var hl2Orange = !!(ctrl111Alive && (ka20CoilOpen || ka20AuxCt.mode !== 'normal'));
    var hl3Orange = !!(ctrl111Alive && (
      km11CoilOpen || km12CoilOpen || km21CoilOpen || km22CoilOpen ||
      km11MainCt.mode !== 'normal' || km12MainCt.mode !== 'normal' || km21MainCt.mode !== 'normal' || km22MainCt.mode !== 'normal' ||
      km11NoCt.mode !== 'normal' || km12NoCt.mode !== 'normal' || km21NoCt.mode !== 'normal' || km22NoCt.mode !== 'normal' ||
      km11NcCt.mode !== 'normal' || km12NcCt.mode !== 'normal' || km21NcCt.mode !== 'normal' || km22NcCt.mode !== 'normal'
    ));
    var hl = {
      HL1: !ctrl111Alive ? 'off' : (hl1Orange ? 'orange' : (km1On ? ((km1AuxFbCt.closed && !fu5Open && !fu7Open && !jk1Bad) ? 'green' : 'red') : ((l1SenseOk && !fu5Open && !fu7Open && !jk1Bad && !km1AuxFbCt.welded) ? 'off' : 'red'))),
      HL2: !ctrl111Alive ? 'off' : (hl2Orange ? 'orange' : (km2On ? ((km2AuxFbCt.closed && !fu6Open && !fu8Open && !jk2Bad) ? 'green' : 'red') : ((l2SenseOk && !fu6Open && !fu8Open && !jk2Bad && !km2AuxFbCt.welded) ? 'off' : 'red'))),
      HL3: !ctrl111Alive ? 'off' : (hl3Orange ? 'orange' : (hvacFault ? 'red' : ((compStatus.m11 || compStatus.m21) ? 'green' : 'off'))),
      HL4: !ctrl111Alive ? 'off' : ((cdqInputOk && nbq1Alive && nbq2Alive && !nbq1SenseBad && !nbq2SenseBad) ? 'green' : (dc600BusOk ? 'red' : 'off')),
      HL5: (!ctrl111NegOk || isOpen(state, '200')) ? 'off' : (insulFault ? 'red' : 'off'),
      HL6: !ctrl111NegOk ? 'off' : (inv1InputOk ? 'green' : 'red')
    };

    // ==================== 6. 构建导线实时带电状态表 ====================
    var hvacUnit1Power = { U11: q11On, U12: q11On, U14: q11On, U16: q11On, V16: q11On, W16: q11On, U17: q11On, U18: q11On && brOn('Q13'), U19: q11On && brOn('Q14') };
    var hvacUnit2Power = { U21: q21On, U24: q21On, U26: q21On, U27: q21On, U28: q21On && brOn('Q23'), U29: q21On && brOn('Q24') };
    var boilerPhaseOk = { U34: nbq2PhaseU, V34: nbq2PhaseV, W34: nbq2PhaseW };
    var branchPhaseMap = { U31: 'U3', V31: 'V3', W31: 'W3', U32: 'U3', V32: 'V3', W32: 'W3' };
    var branchMagMap = { U3: vUMag, V3: vVMag, W3: vWMag };

    data.WIRES.forEach(function (w) {
      var f = getFault(state, w.id);
      var energized = false;
      var vLabel = '0V';
      var danger = false;

      if (w.system === 'dc600') {
        if (w.id === '+601' || w.id === '-601') energized = l1InOk;
        else if (w.id === '+602' || w.id === '-602') energized = l2InOk;
        else if (w.id === '+611' || w.id === '-611') energized = l1PreOk;
        else if (w.id === '+621' || w.id === '-621') energized = l2PreOk;
        else if (w.id === '+600' || w.id === '-600') energized = dc600BusOk;
        else if (w.id === '+631' || w.id === '-631') energized = dc600BusOk && !isOpen(state, w.id);
        else if (w.id === '+603' || w.id === '-603') energized = underBox600Ok;
        else if (w.id === '+605') energized = q15On;
        else if (w.id === '+606') energized = q16On;
        else if (w.id === '+615' || w.id === '-615') energized = dr15EnergizedRaw && !dr15Open;
        else if (w.id === '+616' || w.id === '-616') energized = dr16EnergizedRaw && !dr16Open;
        else if (w.id === 'DR15_OPEN') energized = dr15EnergizedRaw && !dr15Open;
        else if (w.id === 'DR15_INSUL') { energized = dr15InsulActive; danger = dr15InsulActive; }
        else if (w.id === 'DR16_OPEN') energized = dr16EnergizedRaw && !dr16Open;
        else if (w.id === 'DR16_INSUL') { energized = dr16InsulActive; danger = dr16InsulActive; }
        else if (w.id === '+118') energized = ctrl.sb1 && ctrl111Alive && !r1Open;
        else if (w.id === 'R1_RES') energized = ctrl.sb1 && ctrl111Alive && !isOpen(state, '+118') && !r1Open;
        else if (w.id === 'FU5_FUSE') energized = l1SenseOk;
        else if (w.id === 'FU7_FUSE') energized = l1PreOk && !fu7Open;
        else if (w.id === 'FU35_FUSE') energized = l1InOk && !fu35Open;
        else if (w.id === 'FU37_FUSE') energized = l1InOk && !fu37Open;
        else if (w.id === 'FU6_FUSE') energized = l2SenseOk;
        else if (w.id === 'FU8_FUSE') energized = l2PreOk && !fu8Open;
        else if (w.id === 'FU36_FUSE') energized = l2InOk && !fu36Open;
        else if (w.id === 'FU38_FUSE') energized = l2InOk && !fu38Open;
        else if (w.id === 'FU1_FUSE') energized = dc600BusOk && brOn('FU1') && !fu1FuseOpen;
        else if (w.id === 'FU2_FUSE') energized = dc600BusOk && brOn('FU2') && !fu2FuseOpen;
        else if (w.id === 'KM1_MAIN_STUCK') energized = km1On;
        else if (w.id === 'BK_Q1_NEG') energized = l1PreOk;
        vLabel = (w.id === 'DR15_INSUL' || w.id === 'DR16_INSUL') ? (energized ? '漏电135mA!' : (isOpen(state, w.id) ? '已隔离' : '绝缘正常')) : (energized ? (dc600BusV || ctrl.vLine1).toFixed(0) + 'V DC' : '0V');
      } else if (w.id === 'N3') {
        energized = isoSourceOk && !isOpen(state, 'N3');
        vLabel = isoSourceOk ? 'VN=' + vNMag.toFixed(1) + 'V' : '0V';
        danger = isoSourceOk && vNMag > 25;
      } else if (w.id === 'N7') {
        energized = isoSourceOk && q5On && !isOpen(state, 'N7');
        vLabel = pfjN7VoltageToPE > 50 ? '220V!' : (energized ? 'VN=' + vNMag.toFixed(1) + 'V' : '0V');
        danger = pfjN7VoltageToPE > 50 || (energized && vNMag > 25);
      } else if (w.id === 'N31') {
        energized = isoSourceOk && q17On && !isOpen(state, 'N31');
        vLabel = energized ? 'VN=' + vNMag.toFixed(1) + 'V' : '0V';
        danger = energized && vNMag > 25;
      } else if (w.id === 'N32') {
        energized = isoSourceOk && q22On && !isOpen(state, 'N32');
        vLabel = energized ? 'VN=' + vNMag.toFixed(1) + 'V' : '0V';
        danger = energized && vNMag > 25;
      } else if (w.id === 'U3' || w.id === 'V3' || w.id === 'W3') {
        energized = isoSourceOk && !isOpen(state, w.id);
        var m3 = branchMagMap[w.id];
        vLabel = energized ? m3.toFixed(1) + 'V' : '0V';
        danger = energized && (m3 > 253 || m3 < 187);
      } else if (w.id === 'U7') {
        energized = isoSourceOk && q5On && !isOpen(state, 'U3') && !isOpen(state, 'U7');
        vLabel = energized ? vUMag.toFixed(1) + 'V' : '0V';
        danger = energized && (vUMag > 253 || vUMag < 187);
      } else if (branchPhaseMap[w.id]) {
        var ph3 = branchPhaseMap[w.id];
        var swOk = w.id.charAt(2) === '1' ? q17On : q22On;
        energized = isoSourceOk && swOk && !isOpen(state, ph3) && !isOpen(state, w.id);
        var mBr = branchMagMap[ph3];
        vLabel = energized ? mBr.toFixed(1) + 'V' : '0V';
        danger = energized && (mBr > 253 || mBr < 187);
      } else if (w.id === 'U34' || w.id === 'V34' || w.id === 'W34') {
        energized = underBox600Ok && nbqCtrlOk && boilerPhaseOk[w.id] && brOn('Q6') && !isOpen(state, w.id);
        vLabel = energized ? '380V AC' : '0V';
      } else if (w.id === 'U210' || w.id === 'N210') {
        energized = inv1InputOk && !isOpen(state, w.id);
        vLabel = energized ? '220V AC' : (isOpen(state, 'N210') && inv1InputOk ? '悬空220V!' : '0V');
        danger = isOpen(state, 'N210') && inv1InputOk;
      } else if (w.id === 'U212' || w.id === 'N212') {
        energized = inv1InputOk && brOn('Q8') && !isOpen(state, w.id);
        vLabel = czPowerOk ? '220V AC' : ((isOpen(state, 'N212') || isOpen(state, 'N210')) && inv1InputOk && brOn('Q8') ? '悬空220V!' : '0V');
        danger = (isOpen(state, 'N212') || isOpen(state, 'N210')) && inv1InputOk && brOn('Q8');
      } else if (w.id === 'BK_Q5_HIGHR') {
        energized = isoSourceOk && q5On && !isOpen(state, w.id);
        vLabel = energized ? '220V AC' : '高阻/断';
      } else if (w.system === 'ac_main') {
        if (w.id === 'FU20_FUSE') energized = nbq1Alive && !fu20Open;
        else if (w.id === 'FU21_FUSE') energized = nbq1Alive && !fu21Open;
        else if (w.id === 'FU22_FUSE') energized = nbq2Alive && !fu22Open;
        else if (w.id === 'FU23_FUSE') energized = nbq2Alive && !fu23Open;
        else energized = (w.id.indexOf('1') > -1 ? nbq1Alive : nbq2Alive) && !isOpen(state, w.id);
        vLabel = energized ? '380V AC' : '0V';
      } else if (w.system === 'hvac') {
        if (hvacUnit1Power.hasOwnProperty(w.id)) {
          energized = hvacUnit1Power[w.id] && !bkQ11Ph && !isOpen(state, w.id);
          vLabel = energized ? '380V AC' : '0V';
        } else if (hvacUnit2Power.hasOwnProperty(w.id)) {
          energized = hvacUnit2Power[w.id] && !isOpen(state, w.id);
          vLabel = energized ? '380V AC' : '0V';
        } else {
          energized = hvacCtrlAlive && !isOpen(state, w.id);
          vLabel = energized ? 'ON' : '0V';
        }
      } else if (w.id === '+110') {
        energized = bus110PosOk && bus110NegOk;
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === '-110') {
        energized = bus110NegOk && (bus142Ok || emerg110Ok);
        vLabel = energized ? '0V(负)' : '断开';
      } else if (w.id === '+142') {
        energized = bus142Ok;
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === '+121') {
        energized = load121Ok;
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === '+113') {
        energized = main113Ok && ctrl111NegOk;
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === '+111') {
        energized = ctrl111PosOk && ctrl111NegOk;
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === '-111') {
        energized = ctrl111NegOk && (main113Ok || load121Ok);
        vLabel = energized ? '0V(负)' : (isOpen(state, '-111') ? '浮空110V!' : '0V');
        danger = isOpen(state, '-111');
      } else if (w.id === '+112' || w.id === '-112') {
        energized = hvacCtrlAlive;
        vLabel = energized ? effective110V.toFixed(1) + 'V' : (isOpen(state, '-112') ? '浮空110V!' : '0V');
        danger = isOpen(state, '-112');
      } else if (w.id === '+130') {
        energized = cdqCtrlOk;
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === '+135') {
        energized = nbqCtrlOk;
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === '+114') {
        energized = dy1InputOk;
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === 'AGND') {
        energized = agndOk;
        vLabel = energized ? '0V(AGND)' : '断开';
      } else if (w.id === '+141') {
        energized = req41Ok;
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === '+111A') {
        energized = bus111AOk;
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === '540') {
        energized = bus111AOk && want1 && !isOpen(state, '540');
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === '541') {
        energized = bus111AOk && want2 && !isOpen(state, '541');
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === '+191') {
        energized = ka10On;
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === '+192') {
        energized = ka20On;
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === '+151') {
        energized = km1CoilEnergized;
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === '+152') {
        energized = km2CoilEnergized;
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === '+102') {
        energized = load121Ok && brOn('Q9') && !isOpen(state, '+102');
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === '+101' || w.id === '-101') {
        energized = halfLightOn;
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === '+104') {
        energized = load121Ok && brOn('Q10') && !isOpen(state, '+104');
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === '+103' || w.id === '-103') {
        energized = fullLightOn;
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === '+140' || w.id === '-140') {
        energized = inv1InputOk;
        vLabel = energized ? effective110V.toFixed(1) + 'V' : (isOpen(state, '-140') ? '浮空110V!' : '0V');
        danger = isOpen(state, '-140');
      } else if (w.id === '+108') {
        energized = main113Ok && ctrl111NegOk && brOn('Q31') && !isOpen(state, '+108');
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === '+131') {
        energized = dcAux.emergLight;
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === '+189' || w.id === '-189') {
        energized = load121Ok && brOn('Q89') && !isOpen(state, w.id);
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === '+122') {
        energized = dcAux.boilerCtrl;
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === '+129') {
        energized = dcAux.tckz;
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === '+136') {
        energized = dcAux.toiletDisp;
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === '+132') {
        energized = dcAux.washLight;
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === '+143') {
        energized = dcAux.maintLight;
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === '+117A') {
        energized = dcAux.sideLight;
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === '+160') {
        energized = dcAux.wlan;
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === '+116') {
        energized = dcAux.zwy;
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === '+110C') {
        energized = dcAux.axleRec;
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === '+115' || w.id === '-115') {
        energized = dcAux.fhq;
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === 'FU15_FUSE' || w.id === '+148') {
        energized = dy2InOk;
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === 'FU11_FUSE' || w.id === '+48V1' || w.id === '-48V') {
        energized = dy2OutOk;
        vLabel = energized ? '48.0V DC' : (w.id === '-48V' && isOpen(state, '-48V') && dy2InOk && brOn('FU11') && !isOpen(state, 'FU11_FUSE') ? '浮空48V!' : '0V');
        danger = (w.id === '-48V' && isOpen(state, '-48V') && dy2InOk);
      } else if (w.id === 'FU24_FUSE' || w.id === '+158') {
        energized = dy3InOk;
        vLabel = energized ? effective110V.toFixed(1) + 'V' : '0V';
      } else if (w.id === 'FU25_FUSE' || w.id === '+48V3' || w.id === '-48V1') {
        energized = dy3OutOk;
        vLabel = energized ? '48.0V DC' : (w.id === '-48V1' && isOpen(state, '-48V1') && dy3InOk && brOn('FU25') && !isOpen(state, 'FU25_FUSE') ? '浮空48V!' : '0V');
        danger = (w.id === '-48V1' && isOpen(state, '-48V1') && dy3InOk);
      } else if (w.id === '+12V') {
        energized = sensor12PosOk;
        vLabel = energized ? '+12.0V' : '0V';
      } else if (w.id === '-12V') {
        energized = sensor12NegOk;
        vLabel = energized ? '-12.0V' : '0V';
      } else if (w.id === 'FU12_FUSE') {
        energized = dcAux.zwy;
        vLabel = energized ? '110V ON' : '0V';
      } else if (w.id === 'FU13_FUSE' || w.id === 'FU14_FUSE') {
        energized = dcAux.fhq;
        vLabel = isOpen(state, w.id) ? '已熔断' : (energized ? '110V ON' : '0V');
      } else if (w.id === 'FU16_FUSE') {
        energized = dy1InputOk;
        vLabel = isOpen(state, w.id) ? '已熔断' : (energized ? effective110V.toFixed(1) + 'V' : '0V');
      } else if (w.id === 'FU18_FUSE') {
        energized = dcAux.axleRec;
        vLabel = isOpen(state, w.id) ? '已熔断' : (energized ? '110V ON' : '0V');
      } else if (w.id === 'DC110_LEAK') {
        energized = dc110InsulFault;
        danger = dc110InsulFault;
        vLabel = '漏电' + dc110LeakMa.toFixed(1) + 'mA';
      } else if (w.id === '+24V' || w.id === '-24V') {
        energized = plcAlive;
        vLabel = energized ? '24.0V DC' : '0V';
      } else if (w.id === 'PT100_WA') {
        energized = pt100Ok;
        vLabel = energized ? (100 + 0.385 * ctrl.indoorTemp).toFixed(1) + 'Ω' : 'OL';
      } else if (w.id === '198A') {
        energized = km3Energized;
        vLabel = km3Energized ? '110V' : '0V';
      } else if (w.id === 'VD0_DIODE') {
        energized = !vd0Open && km3CoilOk;
        vLabel = vd0Open ? '开路' : (energized ? '导通' : '0V');
      } else if (w.id === 'VD1_DIODE') {
        energized = !vd1Open && req41Ok;
        vLabel = vd1Open ? '开路' : (energized ? effective110V.toFixed(1) + 'V' : '0V');
      } else if (w.id === 'VD3_DIODE') {
        energized = !vd3Open && dcAux.sideLight;
        vLabel = vd3Open ? '开路' : (energized ? effective110V.toFixed(1) + 'V' : '0V');
      } else if (w.id === 'FU10_FUSE') {
        energized = bus110Alive && !fu10Open;
        vLabel = fu10Open ? '熔断' : (energized ? effective110V.toFixed(1) + 'V' : '0V');
      } else if (w.id === 'FU41_FUSE') {
        energized = main113Ok && ctrl111NegOk && !fu41Open;
        vLabel = fu41Open ? '熔断' : (energized ? effective110V.toFixed(1) + 'V' : '0V');
      } else if (w.id === 'FU9_FUSE') {
        energized = main113Ok && ctrl111NegOk && !fu9Open;
        vLabel = fu9Open ? '熔断' : (energized ? effective110V.toFixed(1) + 'V' : '0V');
      } else if (w.id === '200') {
        energized = insulFault;
        vLabel = insulFault ? '110V 报警' : '0V';
        danger = insulFault;
      } else {
        energized = ctrl111Alive && !isOpen(state, w.id);
        vLabel = energized ? 'ON' : '0V';
      }

      if (w.type === 'sensor_fault') {
        if (!f) { energized = sensor12Ok; vLabel = sensor12Ok ? '正常' : '±12V失电'; }
        else if (f.type === 'open') { energized = false; vLabel = '本体/断线'; danger = true; }
        else if (f.type === 'high_r') { energized = true; vLabel = '虚接' + (f.resistance || 100) + 'Ω'; danger = true; }
        else if (f.type === 'ground') { energized = false; vLabel = '±12V断电'; danger = true; }
        else if (f.type === 'short') { energized = true; vLabel = '短路/满偏'; danger = true; }
      } else if (w.contactMode) {
        if (!f) { energized = true; vLabel = '正常'; }
        else if (f.type === 'open') { energized = false; vLabel = '断路/甩线'; danger = true; }
        else if (f.type === 'high_r') { energized = true; vLabel = '虚接' + (f.resistance || 100) + 'Ω'; danger = true; }
        else if (f.type === 'short') { energized = true; vLabel = '短路/粘连'; danger = true; }
        else { energized = false; vLabel = faultModeText(f.type); danger = true; }
      } else if (w.faultProfile && f) {
        if (w.faultProfile === 'dc110_leak') { energized = true; vLabel = '漏电' + dc110LeakMa.toFixed(1) + 'mA'; danger = true; }
        else if (w.faultProfile === 'fuse') { energized = false; vLabel = '已熔断'; danger = true; }
        else if (w.faultProfile === 'coil') { energized = false; vLabel = '线圈故障'; danger = true; }
        else if (w.faultProfile === 'fan_reverse') { energized = true; vLabel = '风机反转!'; danger = true; }
        else if (w.faultProfile === 'refrigerant') { vLabel = f.type === 'open' ? '铜管泄漏!' : faultModeText(f.type); danger = (f.type !== 'undercharge'); }
        else if (w.faultProfile === 'filter_drier') { vLabel = f.type === 'open' ? '全堵塞!' : faultModeText(f.type); danger = (f.type === 'open'); }
        else if (w.faultProfile === 'condenser_dust' || w.faultProfile === 'evaporator_dust') { vLabel = f.type === 'open' ? '重度全堵!' : faultModeText(f.type); danger = (f.type === 'open' || f.type === 'dust_mid'); }
        else { vLabel = faultModeText(f.type); danger = true; }
      } else {
        if (f && f.type === 'open') {
          if (w.id === 'DR15_OPEN' || w.id === 'DR16_OPEN') vLabel = '烧坏不热';
          else if (w.id === 'DR15_INSUL' || w.id === 'DR16_INSUL') { /* 保留 漏电135mA! / 已隔离 */ }
          else if (w.type === 'breaker_fault' || w.type === 'contactor_fault' || w.type === 'hvac_mech') vLabel = '故障动作';
          else vLabel = '断开(甩线)';
        }
        if (f && f.type === 'ground') { vLabel = '接地!'; danger = true; }
        if (f && f.type === 'short') { vLabel = '短路!'; danger = true; }
      }

      wireStatus[w.id] = {
        energized: energized,
        fault: f ? f.type : 'normal',
        faultObj: f,
        voltageLabel: vLabel,
        danger: danger
      };
    });

    // ==================== 7. 虚拟万用表测试节点表 ====================
    var hvacNegFloat = isOpen(state, '-112') || bkQ4Neg;
    testPoints = {
      PE: { label: 'PE (车体地)', mode: 'REF', val: 0, re: 0, im: 0 },
      '+601': { label: '+601 (I路进线正)', mode: 'DC', val: l1InOk ? ctrl.vLine1 / 2 : 0 },
      '-601': { label: '-601 (I路进线负)', mode: 'DC', val: l1InOk ? -ctrl.vLine1 / 2 : 0 },
      '+600': { label: '+600 (DC600V正母线)', mode: 'DC', val: dc600BusOk ? v600PosToPE : 0 },
      '-600': { label: '-600 (DC600V负母线)', mode: 'DC', val: dc600BusOk ? v600NegToPE : 0 },
      '+615': { label: '+615 (DR15电热I正)', mode: 'DC', val: dr15EnergizedRaw ? v600PosToPE : 0 },
      '+616': { label: '+616 (DR16电热II正)', mode: 'DC', val: dr16EnergizedRaw ? v600PosToPE : 0 },
      U3: { label: 'U3 (隔离变U相)', mode: 'AC', re: eU.re, im: eU.im },
      V3: { label: 'V3 (隔离变V相)', mode: 'AC', re: eV.re, im: eV.im },
      W3: { label: 'W3 (隔离变W相)', mode: 'AC', re: eW.re, im: eW.im },
      N3: { label: 'N3 (交流总零排/负载中性点)', mode: 'AC', re: vN.re, im: vN.im },
      N7: { label: 'N7 (排风机零线端)', mode: 'AC', re: pfjN7VoltageToPE > 50 ? eU.re : vN.re, im: pfjN7VoltageToPE > 50 ? eU.im : vN.im },
      U34: { label: 'U34 (开水炉U相/Q6下口)', mode: 'AC', re: (underBox600Ok && nbqCtrlOk && nbq2PhaseU && brOn('Q6') && !isOpen(state, 'U34')) ? 220 : 0, im: 0 },
      U16: { label: 'U16 (压缩机1-1 U相)', mode: 'AC', re: (q11On && !km16MainU && !isOpen(state, 'U16') && cmd.comp11) ? 220 : 0, im: 0 },
      U212: { label: 'U212 (插座火线)', mode: 'AC', re: (inv1InputOk && brOn('Q8') && !isOpen(state, 'U212')) ? 220 : 0, im: 0 },
      N212: { label: 'N212 (插座零线)', mode: 'AC', re: ((isOpen(state, 'N212') || isOpen(state, 'N210')) && inv1InputOk && brOn('Q8')) ? 220 : 0, im: 0 },
      '+110': { label: '+110 (蓄电池正母线)', mode: 'DC', val: bus110PosOk ? effective110V : 0 },
      '-110': { label: '-110 (蓄电池负母线)', mode: 'DC', val: 0 },
      '+121': { label: '+121 (KM4后负载母线)', mode: 'DC', val: load121Ok ? effective110V : 0 },
      '+113': { label: '+113 (Q19前主控母线)', mode: 'DC', val: (main113Ok && ctrl111NegOk) ? effective110V : 0 },
      '+111': { label: '+111 (控制总正)', mode: 'DC', val: ctrl111PosOk ? effective110V : 0 },
      '-111': { label: '-111 (控制总负端)', mode: 'DC', val: isOpen(state, '-111') ? (ctrl111PosOk ? effective110V : 0) : 0 },
      '+191': { label: '+191 (KA10线圈正端)', mode: 'DC', val: (bus111AOk && want1 && !want2 && !isOpen(state, '+191') && !km2NcOpen) ? effective110V : 0 },
      'KM1_A1': { label: 'KM1_A1 (KM1线圈正)', mode: 'DC', val: (km1CoilEnergized && ctrl111Alive) ? effective110V : 0 },
      'KM1_A2': { label: 'KM1_A2 (KM1线圈负)', mode: 'DC', val: (isOpen(state, '-111') && ctrl111PosOk) ? effective110V : 0 },
      'Q4_3': { label: 'Q4_3 (Q4负极上口)', mode: 'DC', val: isOpen(state, '-111') ? effective110V : 0 },
      'Q4_4': { label: 'Q4_4 (Q4负极下口)', mode: 'DC', val: hvacNegFloat ? (hvacCtrlPosOk ? effective110V : 0) : 0 },
      '+112': { label: '+112 (空调控制正)', mode: 'DC', val: hvacCtrlPosOk ? effective110V : 0 },
      '-112': { label: '-112 (空调控制负端)', mode: 'DC', val: hvacNegFloat ? (hvacCtrlPosOk ? effective110V : 0) : 0 },
      '+24V': { label: '+24V (PLC电源正)', mode: 'DC', val: plc24PosOk ? 24.0 : 0 },
      '-24V': { label: '-24V (PLC电源负)', mode: 'DC', val: isOpen(state, '-24V') ? (plc24PosOk ? 24.0 : 0) : 0 },
      '-140': { label: '-140 (单相逆变负)', mode: 'DC', val: isOpen(state, '-140') ? effective110V : 0 },
      '198A': { label: '198A (供电允许)', mode: 'DC', val: km3Energized ? effective110V : 0 },
      'PT100_WA': { label: 'PT100_WA (温度探头端)', mode: 'DC', val: 0 },
      '556': { label: '556 (冷凝风机14控制)', mode: 'DC', val: (hvacCtrlPosOk && m11Running && cmd.cond1) ? effective110V : 0 },
      '187': { label: '187 (压缩机1-1/FP11前)', mode: 'DC', val: (hvacCtrlPosOk && m14Running && cmd.comp11) ? effective110V : 0 },
      '189': { label: '189 (FP11后→KM16)', mode: 'DC', val: (hvacCtrlPosOk && m14Running && cmd.comp11 && !fp11Tripped) ? effective110V : 0 },
      '287': { label: '287 (压缩机1-2/FP12前)', mode: 'DC', val: (hvacCtrlPosOk && m14Running && cmd.comp12) ? effective110V : 0 },
      '289': { label: '289 (FP12后→KM17)', mode: 'DC', val: (hvacCtrlPosOk && m14Running && cmd.comp12 && !fp12Tripped) ? effective110V : 0 },
      '63': { label: '63 (预热1-1/FT13前)', mode: 'DC', val: (hvacCtrlPosOk && m11Running && cmd.heat11) ? effective110V : 0 },
      '64': { label: '64 (FT13后→KM18)', mode: 'DC', val: (hvacCtrlPosOk && m11Running && cmd.heat11 && !ft13Open) ? effective110V : 0 },
      '566': { label: '566 (冷凝风机24控制)', mode: 'DC', val: (hvacCtrlPosOk && m21Running && cmd.cond2) ? effective110V : 0 },
      '387': { label: '387 (压缩机2-1/FP21前)', mode: 'DC', val: (hvacCtrlPosOk && m24Running && cmd.comp21) ? effective110V : 0 },
      '389': { label: '389 (FP21后→KM26)', mode: 'DC', val: (hvacCtrlPosOk && m24Running && cmd.comp21 && !fp21Tripped) ? effective110V : 0 },
      '487': { label: '487 (压缩机2-2/FP22前)', mode: 'DC', val: (hvacCtrlPosOk && m24Running && cmd.comp22) ? effective110V : 0 },
      '489': { label: '489 (FP22后→KM27)', mode: 'DC', val: (hvacCtrlPosOk && m24Running && cmd.comp22 && !fp22Tripped) ? effective110V : 0 },
      '67': { label: '67 (预热2-1/FT23前)', mode: 'DC', val: (hvacCtrlPosOk && m21Running && cmd.heat21) ? effective110V : 0 },
      '68': { label: '68 (FT23后→KM28)', mode: 'DC', val: (hvacCtrlPosOk && m21Running && cmd.heat21 && !ft23Open) ? effective110V : 0 },
      '+130': { label: '+130 (充电机控制)', mode: 'DC', val: cdqCtrlOk ? effective110V : 0 },
      '+135': { label: '+135 (逆变器控制)', mode: 'DC', val: nbqCtrlOk ? effective110V : 0 },
      '+48V1': { label: '+48V1 (尾灯电源输出)', mode: 'DC', val: dy2OutOk ? 48.0 : 0 },
      '-48V': { label: '-48V (尾灯电源负端)', mode: 'DC', val: (dy2InOk && brOn('FU11') && !isOpen(state, 'FU11_FUSE') && isOpen(state, '-48V')) ? 48.0 : 0 },
      '+48V3': { label: '+48V3 (列尾电源输出)', mode: 'DC', val: dy3OutOk ? 48.0 : 0 },
      '-48V1': { label: '-48V1 (列尾电源负端)', mode: 'DC', val: (dy3InOk && brOn('FU25') && !isOpen(state, 'FU25_FUSE') && isOpen(state, '-48V1')) ? 48.0 : 0 },
      '+12V': { label: '+12V (传感器电源正)', mode: 'DC', val: sensor12PosOk ? 12.0 : 0 },
      '-12V': { label: '-12V (传感器电源负)', mode: 'DC', val: sensor12NegOk ? -12.0 : 0 },
      'AGND': { label: 'AGND (模拟量参考地)', mode: 'DC', val: 0 }
    };

    // ==================== 8. 全图统一动态信号表 cadSignals 与传感器实时读数 sensorMeta ====================
    var hwSig = function (ct) {
      if (ct.mode === 'high_r' && !ct.opened) return 'fault';
      if (ct.welded) return 'fault';
      return !!ct.closed;
    };
    var ka15AuxCt = evalContact(state, 'KA15_AUX', false, nbq1Alive, false);
    var ka16AuxCt = evalContact(state, 'KA16_AUX', false, nbq2Alive, false);
    var ka17AuxCt = evalContact(state, 'KA17_AUX', false, cdqInputOk, false);
    var ka18AuxCt = evalContact(state, 'KA18_AUX', false, false, false);
    var ka25AuxCt = evalContact(state, 'KA25_AUX', false, !nbq1Alive && dc600BusOk, false);
    var ka26AuxCt = evalContact(state, 'KA26_AUX', false, !nbq2Alive && dc600BusOk, false);
    var ka27AuxCt = evalContact(state, 'KA27_AUX', false, !cdqInputOk && dc600BusOk, false);
    var km18AuxCt = evalContact(state, 'KM18_AUX', false, compStatus.dr11, false);
    var km19AuxCt = evalContact(state, 'KM19_AUX', false, compStatus.dr12, false);
    var km28AuxCt = evalContact(state, 'KM28_AUX', false, compStatus.dr21, false);
    var km29AuxCt = evalContact(state, 'KM29_AUX', false, compStatus.dr22, false);
    var km16AuxCt = evalContact(state, 'KM16_AUX', false, compStatus.m16, false);
    var km17AuxCt = evalContact(state, 'KM17_AUX', false, compStatus.m17, false);
    var km26AuxCt = evalContact(state, 'KM26_AUX', false, compStatus.m26, false);
    var km27AuxCt = evalContact(state, 'KM27_AUX', false, compStatus.m27, false);

    // 统一上报 PLC1 15 路辅助反馈触点故障 (570~576 / 500~507)
    [
      ['KA15_AUX', 'KA15逆变1正常反馈', '570', ka15AuxCt],
      ['KA16_AUX', 'KA16逆变2正常反馈', '571', ka16AuxCt],
      ['KA17_AUX', 'KA17充电机正常反馈', '572', ka17AuxCt],
      ['KA18_AUX', 'KA18逆变减载反馈', '576', ka18AuxCt],
      ['KA25_AUX', 'KA25逆变1故障反馈', '573', ka25AuxCt],
      ['KA26_AUX', 'KA26逆变2故障反馈', '574', ka26AuxCt],
      ['KA27_AUX', 'KA27充电机故障反馈', '575', ka27AuxCt],
      ['KM18_AUX', 'KM18预热1-1运行反馈', '500', km18AuxCt],
      ['KM19_AUX', 'KM19预热1-2运行反馈', '501', km19AuxCt],
      ['KM28_AUX', 'KM28预热2-1运行反馈', '502', km28AuxCt],
      ['KM29_AUX', 'KM29预热2-2运行反馈', '503', km29AuxCt],
      ['KM16_AUX', 'KM16压机1-1运行反馈', '504', km16AuxCt],
      ['KM17_AUX', 'KM17压机1-2运行反馈', '505', km17AuxCt],
      ['KM26_AUX', 'KM26压机2-1运行反馈', '506', km26AuxCt],
      ['KM27_AUX', 'KM27压机2-2运行反馈', '507', km27AuxCt]
    ].forEach(function (it) {
      var ct = it[3];
      if (ct.mode === 'normal') return;
      var mt = faultModeText(ct.mode, ct.r);
      var sev = (ct.mode === 'high_r' && !ct.opened) ? 'warn' : 'danger';
      addAlarm(sev, it[1] + ' (PLC1-' + it[2] + ') 故障：' + mt, it[1] + '辅助常开触点异常 (' + mt + ')，将导致 PLC1 输入通道 ' + it[2] + ' 状态误判！', '7C', '断电排查 ' + it[0] + ' 触点通断、虚接或粘连，并核对 PLC1 通道 ' + it[2] + ' 接线。');
      addAffected(it[0], it[1], '通道' + it[2] + ' ' + mt, sev);
    });

    var cadSignals = {
      // 电源与核心母线
      dc600BusOk: !!dc600BusOk,
      l1InOk: !!l1InOk,
      l2InOk: !!l2InOk,
      l1SenseOk: !!l1SenseOk,
      l2SenseOk: !!l2SenseOk,
      fu7Ok: !!(l1PreOk && !fu7Open),
      fu35Ok: !!(l1InOk && !fu35Open),
      fu37Ok: !!(l1InOk && !fu37Open),
      fu8Ok: !!(l2PreOk && !fu8Open),
      fu36Ok: !!(l2InOk && !fu36Open),
      fu38Ok: !!(l2InOk && !fu38Open),
      fu20Ok: !!(nbq1Alive && !fu20Open),
      fu21Ok: !!(nbq1Alive && !fu21Open),
      fu22Ok: !!(nbq2Alive && !fu22Open),
      fu23Ok: !!(nbq2Alive && !fu23Open),
      nbq1Ok: !!nbq1Alive,
      nbq2Ok: !!nbq2Alive,
      cdqOk: !!cdqInputOk,
      inv1Ok: !!inv1InputOk,
      bus110Ok: !!bus110Alive,
      battInput110Ok: !!(bus110NegOk && !isOpen(state, '+110')),
      q44BypassOk: !!q44BypassOk,
      main113Ok: !!(main113Ok && ctrl111NegOk),
      ctrl111Ok: !!ctrl111Alive,
      hvacCtrlOk: !!hvacCtrlAlive,
      plcAlive: !!plcAlive,
      dc12Ok: !!sensor12Ok,
      pt100Ok: !!pt100Ok,
      insulTest: !!(ctrl.sb1 && ctrl111Alive && !isOpen(state, '+118') && !r1Open),
      insulAlarm: !!insulFault,
      sb3Tripped: !!ctrl.sb3,
      sb2Active: !!(ctrl.sb2 && req41Ok),
      sb5Alarm: !!(ctrl.sb5 && dcAux.lightCtrlBox),
      fu10Ok: !!(bus110Alive && !fu10Open),
      fu41Ok: !!(main113Ok && ctrl111NegOk && !fu41Open),
      fu9Ok: !!(main113Ok && ctrl111NegOk && !fu9Open),
      battOk: !!(ctrl.battVoltage > 60 && !isOpen(state, '+110') && !isOpen(state, '-110')),
      dlc1Ok: !!l1InOk,
      dlc2Ok: !!l2InOk,
      tlmkOk: !!(sensor12Ok && !tlmkF && !jk13F && bus110Alive),
      // 转换开关与继电器
      sa1_pos: ctrl.sa1,
      sa2_pos: ctrl.sa2,
      sa3_pos: sa3.id,
      sa4_pos: ctrl.sa4,
      ka10On: !!ka10On,
      ka20On: !!ka20On,
      km1On: !!km1On,
      km2On: !!km2On,
      km3On: !!km3Energized,
      ka3On: !!ka3CoilOk,
      ka4On: !!ka4CoilOk,
      ka34Ret: !!(ka3CoilOk || ka4CoilOk),
      bus111AOk: !!bus111AOk,
      sa1_12: !!(bus111AOk && ctrl.sa1 === 'test1'),
      sa1_34: !!(plcAlive && ctrl.sa1 === 'auto'),
      sa1_56: !!(main113Ok && ctrl111NegOk && ctrl.sa1 === 'auto'),
      sa1_78: !!(bus111AOk && ctrl.sa1 === 'test2'),
      sa1_910: !!(main113Ok && ctrl111NegOk && ctrl.sa1 === 'auto'),
      sa4_56: !!(main113Ok && ctrl111NegOk && sa4.emerg),
      q41On: !!q41FeedOk,
      q42On: !!q42FeedOk,
      // SA2 / KA3 / KA4 硬接线输出 (严格按 SA2 触点黑点导通: 自动位仅3-4/5-6通，试验冷仅1-2/9-10通，试验暖仅7-8/11-12通!)
      hw_400: !!(hvacCtrlAlive && ctrl.sa2 === 'test_cool'),
      hw_404: !!(hvacCtrlAlive && ctrl.sa2 === 'test_heat'),
      hw_401: !!(hvacCtrlAlive && ctrl.sa2 === 'auto'),
      hw_520: !!(plcAlive && ctrl.sa2 === 'auto'),
      hw_402: !!(hvacCtrlAlive && ctrl.sa2 === 'test_heat'),
      hw_403: !!(hvacCtrlAlive && ctrl.sa2 === 'test_cool'),
      hw_555: hwSig(ka4_555),
      hw_565: hwSig(ka4_565),
      hw_556: hwSig(ka4_556),
      hw_566: hwSig(ka4_566),
      hw_187: hwSig(ka4_187),
      hw_387: hwSig(ka4_387),
      hw_287: hwSig(ka4_287),
      hw_487: hwSig(ka4_487),
      hw_554: hwSig(ka3_554),
      hw_564: hwSig(ka3_564),
      hw_63: hwSig(ka3_63),
      hw_67: hwSig(ka3_67),
      hw_557: hwSig(ka3_557),
      hw_43: hwSig(ka3_43),
      hw_45: hwSig(ka3_45),
      hw_567: hwSig(ka3_567),
      // PLC1 左侧数字量输入
      in_570: !!(plcAlive && ka15AuxCt.closed),
      in_571: !!(plcAlive && ka16AuxCt.closed),
      in_572: !!(plcAlive && ka17AuxCt.closed),
      in_573: (plcAlive && ka25AuxCt.closed) ? 'fault' : false,
      in_574: (plcAlive && ka26AuxCt.closed) ? 'fault' : false,
      in_575: (plcAlive && ka27AuxCt.closed) ? 'fault' : false,
      in_576: (plcAlive && ka18AuxCt.closed) ? 'fault' : false,
      in_530: (plcAlive && fr14Open) ? 'fault' : false,
      in_531: (plcAlive && fr24Open) ? 'fault' : false,
      in_526: (plcAlive && (comp11Fault || fp11Tripped || ft13Open || ka11AuxCt.welded || ka13AuxCt.welded)) ? 'fault' : false,
      in_527: (plcAlive && (fp12Tripped || ft14Open || isOpen(state, 'U17') || ka12AuxCt.welded || ka14AuxCt.welded)) ? 'fault' : false,
      in_528: (plcAlive && (comp21Fault || fp21Tripped || ft23Open || ka21AuxCt.welded || ka23AuxCt.welded)) ? 'fault' : false,
      in_529: (plcAlive && (fp22Tripped || ft24Open || isOpen(state, 'U27') || ka22AuxCt.welded || ka24AuxCt.welded)) ? 'fault' : false,
      in_520: !!(plcAlive && ctrl.sa2 === 'auto'),
      in_521: !!(plcAlive && km1AuxFbCt.closed),
      in_522: !!(plcAlive && km2AuxFbCt.closed),
      in_523: !!(plcAlive && ctrl.sa1 === 'auto'),
      in_524: (plcAlive && ctrl.sb3) ? 'fault' : false,
      // PLC1 / PLC2 模拟量通道 (耦合传感器故障!)
      a1: jk1F ? 'fault' : !!(sensor12Ok && l1SenseOk),
      a2: jk2F ? 'fault' : !!(sensor12Ok && l2SenseOk),
      a3: jk3F ? 'fault' : !!(sensor12Ok && dc600BusOk),
      a4: (jk13F || tlmkF) ? 'fault' : !!(sensor12Ok && bus110Alive),
      a5: (jk5F || fu10Open) ? 'fault' : !!(sensor12Ok && bus110Alive),
      a6: jk6F ? 'fault' : !!(sensor12Ok && q11On),
      a7: jk6F ? 'fault' : !!(sensor12Ok && q11On),
      a8: jk6F ? 'fault' : !!(sensor12Ok && q11On),
      a9: jk7F ? 'fault' : !!(sensor12Ok && q21On),
      a10: jk7F ? 'fault' : !!(sensor12Ok && q21On),
      a11: jk7F ? 'fault' : !!(sensor12Ok && q21On),
      a12: (insulFault || jk8F) ? 'fault' : !!(sensor12Ok && ctrl111Alive),
      a13: jk9F ? 'fault' : !!(sensor12Ok && nbq1Alive && !fu20Open),
      a14: jk9F ? 'fault' : !!(sensor12Ok && nbq1Alive && !fu20Open),
      a15: jk10F ? 'fault' : !!(sensor12Ok && nbq2Alive && !fu22Open),
      a16: jk10F ? 'fault' : !!(sensor12Ok && nbq2Alive && !fu22Open),
      a18: jk11SenseBad ? 'fault' : !!(sensor12Ok && l1InOk),
      a19: jk12SenseBad ? 'fault' : !!(sensor12Ok && l2InOk),
      a82: (jk4F || fu9Open) ? 'fault' : !!(sensor12Ok && bus110Alive),
      a83: (jk14F || fu41Open) ? 'fault' : !!(sensor12Ok && bus110Alive),
      // PLC1 右侧指示灯/SA1输出与接触器梯形图 (严格强弱风互斥!)
      out_547: hl.HL5 === 'red' ? 'fault' : false,
      out_546: hl.HL4 === 'red' ? 'fault' : false,
      out_545: hl.HL4 === 'green',
      out_544: hl.HL3 === 'red' ? 'fault' : false,
      out_543: hl.HL2 === 'red' ? 'fault' : false,
      out_542: hl.HL1 === 'red' ? 'fault' : false,
      out_541: !!(main113Ok && ctrl111NegOk && ctrl.sa1 === 'auto' && ka20On),
      out_541c: !!(main113Ok && ctrl111NegOk && ctrl.sa1 === 'auto' && plcAlive),
      out_540: !!(main113Ok && ctrl111NegOk && ctrl.sa1 === 'auto' && ka10On),
      out_540c: !!(main113Ok && ctrl111NegOk && ctrl.sa1 === 'auto' && plcAlive),
      km8: !!compStatus.dr15,
      km9: !!compStatus.dr16,
      km24: !!compStatus.m24,
      km22: !!km22CoilOn,
      km21: !!km21CoilOn,
      km27: !!compStatus.m27,
      km26: !!compStatus.m26,
      km29: !!compStatus.dr22,
      km28: !!compStatus.dr21,
      km14: !!compStatus.m14,
      km12: !!km12CoilOn,
      km11: !!km11CoilOn,
      km17: !!compStatus.m17,
      km16: !!compStatus.m16,
      km19: !!compStatus.dr12,
      km18: !!compStatus.dr11,
      // PLC1 右下角反馈输入 500..511 (通过 KM16~KM29 辅助触点!)
      fb_500: !!(plcAlive && km18AuxCt.closed),
      fb_501: !!(plcAlive && km19AuxCt.closed),
      fb_502: !!(plcAlive && km28AuxCt.closed),
      fb_503: !!(plcAlive && km29AuxCt.closed),
      fb_504: !!(plcAlive && km16AuxCt.closed),
      fb_505: !!(plcAlive && km17AuxCt.closed),
      fb_506: !!(plcAlive && km26AuxCt.closed),
      fb_507: !!(plcAlive && km27AuxCt.closed),
      fb_508: (plcAlive && fr11Open) ? 'fault' : false,
      fb_509: (plcAlive && fr21Open) ? 'fault' : false,
      fb_510: (plcAlive && fr12Open) ? 'fault' : false,
      fb_511: (plcAlive && fr22Open) ? 'fault' : false,
      // 保护开关状态 (正常true, 动作fault)
      fp11_ok: fp11Tripped ? 'fault' : true,
      fp12_ok: fp12Tripped ? 'fault' : true,
      ft13_ok: ft13Open ? 'fault' : true,
      ft14_ok: ft14Open ? 'fault' : true,
      fp21_ok: fp21Tripped ? 'fault' : true,
      fp22_ok: fp22Tripped ? 'fault' : true,
      ft23_ok: ft23Open ? 'fault' : true,
      ft24_ok: ft24Open ? 'fault' : true,
      // 热继电器触点状态 (正常true, 故障动作fault)
      fr11_ok: fr11Open ? 'fault' : true,
      fr12_ok: fr12Open ? 'fault' : true,
      fr21_ok: fr21Open ? 'fault' : true,
      fr22_ok: fr22Open ? 'fault' : true,
      fr14_ok: fr14Open ? 'fault' : true,
      fr24_ok: fr24Open ? 'fault' : true,
      // KA11~KA24 故障锁存继电器
      ka11Fault: (hvacCtrlAlive && (comp11Fault || fp11Tripped || !fa16Ct.closed || ka11AuxCt.welded)) ? 'fault' : false,
      ka12Fault: (hvacCtrlAlive && (fp12Tripped || isOpen(state, 'U17') || !fa17Ct.closed || ka12AuxCt.welded)) ? 'fault' : false,
      ka13Fault: (hvacCtrlAlive && (ft13Open || ka13AuxCt.welded)) ? 'fault' : false,
      ka14Fault: (hvacCtrlAlive && (ft14Open || ka14AuxCt.welded)) ? 'fault' : false,
      ka21Fault: (hvacCtrlAlive && (comp21Fault || fp21Tripped || !fa26Ct.closed || ka21AuxCt.welded)) ? 'fault' : false,
      ka22Fault: (hvacCtrlAlive && (fp22Tripped || isOpen(state, 'U27') || !fa27Ct.closed || ka22AuxCt.welded)) ? 'fault' : false,
      ka23Fault: (hvacCtrlAlive && (ft23Open || ka23AuxCt.welded)) ? 'fault' : false,
      ka24Fault: (hvacCtrlAlive && (ft24Open || ka24AuxCt.welded)) ? 'fault' : false,
      // HL1~HL6 灯支路 (含改进五橙色故障警示灯)
      hl1_green: hl.HL1 === 'green',
      hl1_red: hl.HL1 === 'red' ? 'fault' : false,
      hl1_orange: hl.HL1 === 'orange',
      hl2_green: hl.HL2 === 'green',
      hl2_red: hl.HL2 === 'red' ? 'fault' : false,
      hl2_orange: hl.HL2 === 'orange',
      hl3_green: hl.HL3 === 'green',
      hl3_red: hl.HL3 === 'red' ? 'fault' : false,
      hl3_orange: hl.HL3 === 'orange',
      hl4_green: hl.HL4 === 'green',
      hl4_red: hl.HL4 === 'red' ? 'fault' : false,
      hl5_red: hl.HL5 === 'red' ? 'fault' : false,
      hl6_green: hl.HL6 === 'green',
      hl6_red: hl.HL6 === 'red' ? 'fault' : false,
      // Row E 照明/防滑器/辅助电源/左侧继电器/列车网补充信号
      km5Coil: km5CoilOn,
      km6Coil: km6CoilOn,
      km7Coil: km7Energized,
      emergLight: !!dcAux.emergLight,
      halfLight: !!halfLightOn,
      fullLight: !!fullLightOn,
      fhqOk: !!dcAux.fhq,
      zwyOk: !!dcAux.zwy,
      axleRecOk: !!dcAux.axleRec,
      toiletDispOk: !!dcAux.toiletDisp,
      dy2OutOk: !!dy2OutOk,
      dy3OutOk: !!dy3OutOk,
      q12OutOk: !!dcAux.sideLight,
      req41Ok: !!req41Ok,
      km3AllowOk: !!km3Energized,
      trainNetOk: !!plcAlive,
      trainNet1: !!(plcAlive && sa3.id === 'line1'),
      trainNet2: !!(plcAlive && sa3.id === 'line2'),
      isoOk: !!isoSourceOk,
      czOk: !!czPowerOk,
      q15TopOk: !!(dc600BusOk && brOn('FU1')),
      q16TopOk: !!(dc600BusOk && brOn('FU2')),
      ka15On: !!(nbq1Alive && ctrl111Alive),
      ka25On: (dc600BusOk && !nbq1Alive && ctrl111Alive) ? 'fault' : false,
      ka18On: false,
      ka16On: !!(nbq2Alive && ctrl111Alive),
      ka26On: (dc600BusOk && !nbq2Alive && ctrl111Alive) ? 'fault' : false,
      ka17On: !!(cdqInputOk && ctrl111Alive),
      ka27On: (dc600BusOk && !cdqInputOk && ctrl111Alive) ? 'fault' : false,
      km4On: !!(!underVoltCutoff && bus110PosOk && bus110NegOk),
      inv1Norm: !!inv1InputOk,
      inv1Fault: (load121Ok && !inv1InputOk) ? 'fault' : false,
      jyjc190Ok: !!(main113Ok && ctrl111NegOk)
    };

    var sensorMeta = {
      JK1: 'I路电压采样: ' + (jk1F ? sensorLabel(jk1F) : (l1SenseOk ? ctrl.vLine1 + 'V DC' : '失电/FU5断')),
      JK2: 'II路电压采样: ' + (jk2F ? sensorLabel(jk2F) : (l2SenseOk ? ctrl.vLine2 + 'V DC' : '失电/FU6断')),
      JK11: 'I路正对地采样: ' + (jk11F ? sensorLabel(jk11F) : (l1InOk ? v600PosToPE.toFixed(0) + 'V' : '0V')),
      JK12: 'II路正对地采样: ' + (jk12F ? sensorLabel(jk12F) : (l2InOk ? v600PosToPE.toFixed(0) + 'V' : '0V')),
      JK8: '漏电流穿心CT: ' + (jk8F ? sensorLabel(jk8F) + ' (' + leakCurrentMa.toFixed(1) + 'mA)' : leakCurrentMa.toFixed(1) + 'mA (阈值100mA)'),
      JK3: 'DC600V干线电流: ' + (jk3F ? sensorLabel(jk3F) : (dc600BusOk ? ((compStatus.m16 ? 8 : 0) + (compStatus.m26 ? 8 : 0) + (compStatus.dr15 ? 15 : 0) + 12).toFixed(1) + 'A' : '0A')),
      JK6: '机组1三相电流: ' + (jk6F ? sensorLabel(jk6F) : (q11On ? (comp11Fault ? comp11Current.toFixed(1) + 'A(缺相!)' : (compStatus.m16 ? ratedCompA.toFixed(1) + 'A' : '待机')) : '失电')),
      JK7: '机组2三相电流: ' + (jk7F ? sensorLabel(jk7F) : (q21On ? (comp21Fault ? comp21Current.toFixed(1) + 'A(缺相!)' : (compStatus.m26 ? ratedCompA.toFixed(1) + 'A' : '待机')) : '失电')),
      JK9: '逆变器1线电压: ' + (jk9F ? sensorLabel(jk9F) : ((nbq1Alive && !fu20Open) ? '380V AC' : '无信号/FU20断')),
      JK10: '逆变器2线电压: ' + (jk10F ? sensorLabel(jk10F) : ((nbq2Alive && !fu22Open) ? '380V AC' : '无信号/FU22断')),
      JK4: 'DC110V母线电压: ' + (jk4F ? sensorLabel(jk4F) : (fu9Open ? '失电/FU9断' : (bus110Alive ? effective110V.toFixed(1) + 'V' : '0V'))),
      JK5: 'DC110V蓄电池电压: ' + (jk5F ? sensorLabel(jk5F) : (fu10Open ? '失电/FU10断' : (bus110Alive ? effective110V.toFixed(1) + 'V' : '0V'))),
      JK13: 'DC110V漏电流采样: ' + (jk13F ? sensorLabel(jk13F) : (bus110Alive ? dc110LeakMa.toFixed(1) + 'mA' : '0')),
      JK14: 'DC110V正对地采样: ' + (jk14F ? sensorLabel(jk14F) : (fu41Open ? '失电/FU41断' : (bus110Alive ? (effective110V / 2).toFixed(1) + 'V' : '0V'))),
      TLMK: '调理模块 TLMK: ' + (tlmkF ? sensorLabel(tlmkF) : (sensor12Ok ? '±12V正常' : '失电异常')),
      ST: 'PT100车内温度: ' + (pt100Ok ? ctrl.indoorTemp.toFixed(1) + '℃ (' + (100 + 0.385 * ctrl.indoorTemp).toFixed(1) + 'Ω)' : '断线 OL!')
    };

    // 关键母线断线专项诊断 + 全故障点零静默兜底
    var busFaultHints = {
      '+600': ['danger', 'DC600V 主母线正线 +600 断开', 'KM1/KM2 输出正极开路，逆变器 NBQ1/NBQ2、充电机 CDQ、客室电热全部失电停机。', '3A', '断电检查 KM1/KM2 正极汇流排 +600 压接及导通。'],
      '+110': ['danger', 'DC110V 总正母线 +110 断开', '蓄电池及充电机正母线开路，全车 DC110V 控制、照明、应急供电全部丧失。', '1E', '测量蓄电池正端至 Q30/Q44 上口 +110 通断与紧固。'],
      '+142': ['danger', 'DC110V 母线 +142 断开', 'Q30 下口至 KM4 正常供电中断；可闭合 Q44(40A) 应急旁路临时恢复 +121。', '2E', '检查 Q30 下口 +142 至 KM4 触头连线。'],
      '+121': ['danger', 'DC110V 负载母线 +121 断开', 'KM4/Q44 后负载母线失电，客室照明、监控、逆变器1控制、开水炉/集便控制全部失电。', '2E', '检查 KM4 下口 +121 至 Q9/Q10/Q35/Q36/Q38 汇流排。'],
      '+113': ['danger', 'DC110V 主控母线 +113 断开', 'Q19 前主控母线失电，导致 +111 控制电源、JYJC、SA1 自动供电及 Q18 请求电源全部中断。', '2E', '检查 +113 至 Q19/Q18/JYJC 接线端子。'],
      '+111': ['danger', 'DC110V 控制总正线 +111 断开', 'Q19 下口控制总正失电，KM1/KM2/KM3 释放、DY1/PLC 离线、HL1~HL6 全灭。', '2E', '检查 Q19 下口 +111 至各控制支路汇流端。'],
      '+112': ['danger', '空调控制总正线 +112 断开', 'Q4 下口 +112 失电，空调接触器 KM11~KM29 与 KA3/KA4 全部失电停机。', '5A', '检查 Q4(2) 出线 +112 至 SA2/Q41/Q42。'],
      '+114': ['danger', 'DY1 电源模块输入正线 +114 断开', 'FU16 下口 +114 中断，DY1 失电导致 ±24V/±12V 全失，PLC1/PLC2 及传感器离线。', '5B', '检查 FU16 下口至 DY1 输入端子 +114。'],
      'U1': ['danger', 'NBQ1 U相输出线断开', '逆变器1输出缺相，1号空调机组缺相保护或无法正常运行。', '3B', '检查 NBQ1 U1 输出至 Q11/Q13/Q14 接线。'],
      'V1': ['danger', 'NBQ1 V相输出线断开', '逆变器1输出缺相，1号空调机组缺相保护或无法正常运行。', '3B', '检查 NBQ1 V1 输出至 Q11/Q13/Q14 接线。'],
      'W1': ['danger', 'NBQ1 W相输出线断开', '逆变器1输出缺相，1号空调机组缺相保护或无法正常运行。', '3B', '检查 NBQ1 W1 输出至 Q11/Q13/Q14 接线。'],
      'U2': ['danger', 'NBQ2 U相输出线断开', '逆变器2输出缺相，2号空调机组及隔离变/电开水炉缺相。', '3B', '检查 NBQ2 U2 输出至 Q21/隔离变接线。'],
      'V2': ['danger', 'NBQ2 V相输出线断开', '逆变器2输出缺相，2号空调机组及隔离变/电开水炉缺相。', '3B', '检查 NBQ2 V2 输出至 Q21/隔离变接线。'],
      'W2': ['danger', 'NBQ2 W相输出线断开', '逆变器2输出缺相，2号空调机组及隔离变/电开水炉缺相。', '3B', '检查 NBQ2 W2 输出至 Q21/隔离变接线。'],
      'U3': ['danger', '隔离变 U3 输出线断开', 'AC220V 单相支路及伴热/排风机 U 相失电。', '2C', '检查隔离变 U3 端至 Q5/Q17/Q22 接线。'],
      'V3': ['danger', '隔离变 V3 输出线断开', 'AC220V V相单相支路及伴热/插座 V 相失电。', '2C', '检查隔离变 V3 端至各分支接线。'],
      'W3': ['danger', '隔离变 W3 输出线断开', 'AC220V W相单相支路及伴热 W 相失电。', '2C', '检查隔离变 W3 端至各分支接线。'],
      'U34': ['warn', '电开水炉 U34 电源线断开', 'Q6 下口 U34 断开，电开水炉三相缺相停止工作。', '2D', '检查 Q6 下口 U34 至电开水炉端子。'],
      'V34': ['warn', '电开水炉 V34 电源线断开', 'Q6 下口 V34 断开，电开水炉三相缺相停止工作。', '2D', '检查 Q6 下口 V34 至电开水炉端子。'],
      'W34': ['warn', '电开水炉 W34 电源线断开', 'Q6 下口 W34 断开，电开水炉三相缺相停止工作。', '2D', '检查 Q6 下口 W34 至电开水炉端子。'],
      'U210': ['warn', '单相逆变器输出火线 U210 断开', '1~ 单相逆变器输出中断，柜内与客室交流插座 CZ 失电。', '2D', '检查单相逆变器输出端至 Q8 上口 U210 接线。'],
      'U212': ['warn', '交流插座火线 U212 断开', 'Q8 下口 U212 断开，客室交流插座 CZ 失电。', '2D', '检查 Q8 下口至交流插座 U212 接线。']
    };
    Object.keys(state.faults || {}).forEach(function (fid) {
      var ff = state.faults[fid];
      if (!ff) return;
      var w = data.WIRE_MAP[fid];
      if (!w) return;
      var ft = faultModeText(ff.type, ff.resistance);
      var hint = busFaultHints[fid];
      if (hint && ff.type === 'open') {
        var alreadyBus = alarms.some(function (a) { return a.title.indexOf(fid) > -1; });
        if (!alreadyBus) {
          addAlarm(hint[0], hint[1], hint[2], hint[3], hint[4]);
          addAffected(w.label, w.name, ft, hint[0]);
        }
        return;
      }
      var prefix = w.id.replace(/^HVAC_/, '').replace(/_(FUSE|FAULT|COIL|AUX|NC|NO|MAIN|SW|OT|DIRTY|CLOG|LEAK|OPEN|INSUL|RES|DIODE|TRIP|NEG|PH|HIGHR|STUCK)$/, '');
      var extraTokens = {
        'U16': ['M16', '压缩机1-1'], 'V16': ['M16', '压缩机1-1'], 'W16': ['M16', '压缩机1-1'],
        'U26': ['M26', '压缩机2-1'],
        'HVAC_FILTER1_CLOG': ['干燥过滤器1', '系统1 干燥过滤器'],
        'HVAC_FILTER2_CLOG': ['干燥过滤器2', '系统2 干燥过滤器'],
        'HVAC_FILTER3_CLOG': ['干燥过滤器3', '系统3 干燥过滤器'],
        'HVAC_FILTER4_CLOG': ['干燥过滤器4', '系统4 干燥过滤器'],
        'HVAC_LP1_LEAK': ['系统1冷媒', '系统1 制冷剂', 'LP1'],
        'HVAC_LP2_LEAK': ['系统2冷媒', '系统2 制冷剂', 'LP2'],
        'HVAC_LP3_LEAK': ['系统3冷媒', '系统3 制冷剂', 'LP3'],
        'HVAC_LP4_LEAK': ['系统4冷媒', '系统4 制冷剂', 'LP4'],
        'HVAC_HP1_DIRTY': ['冷凝器1'], 'HVAC_HP2_DIRTY': ['冷凝器2'],
        'HVAC_HP3_DIRTY': ['冷凝器3'], 'HVAC_HP4_DIRTY': ['冷凝器4'],
        'HVAC_EVAP1_DIRTY': ['蒸发器1'], 'HVAC_EVAP2_DIRTY': ['蒸发器2'],
        'HVAC_COND_REV1': ['M14 反转'], 'HVAC_COND_REV2': ['M24 反转'],
        'HVAC_EVAP_REV1': ['M11/M12 反转'], 'HVAC_EVAP_REV2': ['M21/M22 反转'],
        '+600': ['DC600V 系统接地'], '-600': ['DC600V 系统接地'],
        '+601': ['DC600V 系统接地'], '-601': ['DC600V 系统接地'],
        '+602': ['DC600V 系统接地'], '-602': ['DC600V 系统接地'],
        '+611': ['DC600V 系统接地'], '+621': ['DC600V 系统接地']
      };
      var matchList = [w.id, w.label].concat(prefix.length >= 2 ? [prefix] : []).concat(extraTokens[w.id] || []);
      var mentioned = alarms.some(function (a) {
        var hay = (a.title || '') + ' ' + (a.detail || '');
        if (w.id === '+600' || w.id === '-600' || w.id === '+601' || w.id === '-601' || w.id === '+602' || w.id === '-602' || w.id === '+611' || w.id === '+621') {
          if (ff.type === 'ground' && hay.indexOf('接地') > -1) return true;
        }
        return matchList.some(function (tok) { return tok && hay.indexOf(tok) > -1; });
      });
      if (!mentioned) {
        var lv = ff.type === 'high_r' ? 'warn' : ((w.system === 'dc600' || w.system === 'ac_main' || w.system === 'hvac') ? 'danger' : 'warn');
        addAlarm(lv, w.label + ' (' + w.name + ') ' + ft, '导线/器件 ' + w.label + '（' + (w.voltage || '') + '，' + (w.desc || '') + '）处于' + ft + '状态，下游支路已受影响或失电。', w.zone, '在图纸 ' + (w.zone || '') + ' 区排查 ' + w.label + ' 上下游端子接线、空开及负载通断。');
        var hasAff = affected.some(function (it) { return it.id === w.id || it.id === w.label || it.id === prefix; });
        if (!hasAff) addAffected(w.label, w.name, ft, lv);
      }
    });

    // 按严重度排序告警
    var sevOrder = { danger: 0, warn: 1, info: 2 };
    alarms.sort(function (a, b) { return (sevOrder[a.level] || 2) - (sevOrder[b.level] || 2); });

    return {
      effectiveBreakers: effTripped,
      trippedNow: trippedNow,
      dc600: {
        l1InOk: l1InOk, l2InOk: l2InOk,
        km1On: km1On, km2On: km2On, km3Energized: km3Energized,
        ka10On: ka10On, ka20On: ka20On,
        busOk: dc600BusOk, busV: dc600BusV,
        underBox600Ok: underBox600Ok,
        nbq1Alive: nbq1Alive,
        nbq2Alive: nbq2Alive,
        vPosToPE: v600PosToPE, vNegToPE: v600NegToPE,
        leakCurrentMa: leakCurrentMa,
        insulFault: insulRawFault,
        sourceLabel: km1On ? 'I路供电 (KM1)' : (km2On ? 'II路供电 (KM2)' : '无主电')
      },
      dc110: {
        busAlive: bus110Alive,
        ctrl111Alive: ctrl111Alive,
        hvacCtrlAlive: hvacCtrlAlive,
        voltage: effective110V,
        leakCurrentMa: dc110LeakMa,
        insulFault: dc110InsulFault,
        cdqRunning: cdqInputOk,
        underVoltCutoff: underVoltCutoff,
        halfLightOn: halfLightOn,
        fullLightOn: fullLightOn,
        czPowerOk: czPowerOk
      },
      vehicle: {
        carNo: carNo,
        carCode: carCode,
        preferLine: preferLine2 ? 2 : 1
      },
      dcAux: dcAux,
      dc48: {
        dy2InOk: dy2InOk,
        dy2OutOk: dy2OutOk,
        dy3InOk: dy3InOk,
        dy3OutOk: dy3OutOk
      },
      dc12: {
        posOk: sensor12PosOk,
        negOk: sensor12NegOk,
        agndOk: agndOk,
        alive: sensor12Ok
      },
      plc: {
        alive: plcAlive,
        pt100Ok: pt100Ok,
        agndOk: agndOk,
        hvacMode: hvacMode,
        hvacLabel: hvacLabel,
        tempDiff: tempDiff
      },
      acNeutral: {
        sourceOk: isoSourceOk,
        status: acNeutralStatus,
        rN3: isFinite(rN3) ? rN3 : null,
        eU: eU, eV: eV, eW: eW,
        vN: vN, vNMag: vNMag, vNAng: cAng(vN),
        uUN: uUN, uVN: uVN, uWN: uWN,
        vU: vUMag, vV: vVMag, vW: vWMag,
        iU: iU, iV: iV, iW: iW, iN: iN,
        pU: pU, pV: pV, pW: pW,
        pfjRunning: pfjBranchOk,
        pfjN7Voltage: pfjN7VoltageToPE,
        boilerOk: boilerOk,
        q17On: q17On,
        q22On: q22On
      },
      hvac: {
        compStatus: compStatus,
        comp11Fault: comp11Fault,
        comp11Current: comp11Current,
        comp21Fault: comp21Fault,
        comp21Current: comp21Current,
        q11On: q11On,
        q21On: q21On
      },
      refrigeration: refrigeration,
      refrigeration2: refrigeration2,
      heaters: heaters,
      hl: hl,
      cadSignals: cadSignals,
      sensorMeta: sensorMeta,
      wireStatus: wireStatus,
      testPoints: testPoints,
      alarms: alarms,
      affected: affected,
      events: events
    };
  }

  /**
   * 虚拟万用表测量两点之间压差 (blindMode=true 时不剧透故障结论)
   */
  function measure(result, nodeA, nodeB, blindMode) {
    var a = result.testPoints[nodeA];
    var b = result.testPoints[nodeB];
    if (!a || !b) return { mode: 'ERR', value: 0, text: '--', note: '无效测试点' };
    if (a.mode === 'AC' || b.mode === 'AC') {
      var ar = a.mode === 'AC' ? a.re : 0;
      var ai = a.mode === 'AC' ? a.im : 0;
      var br = b.mode === 'AC' ? b.re : 0;
      var bi = b.mode === 'AC' ? b.im : 0;
      var diff = cSub(c(ar, ai), c(br, bi));
      var mag = cAbs(diff);
      return {
        mode: 'AC',
        value: mag,
        text: mag.toFixed(1) + ' V~',
        note: blindMode ? '交流电压有效值 (可切 Ω 档断电测通断)' : (mag > 253 ? '异常过压！注意设备烧毁与触电风险' : (nodeA === 'N7' || nodeB === 'N7') && mag > 150 ? '危险！支路零线已通过绕组带电' : '交流有效值')
      };
    }
    var dv = (a.val || 0) - (b.val || 0);
    return {
      mode: 'DC',
      value: dv,
      text: (dv >= 0 ? '' : '-') + Math.abs(dv).toFixed(1) + ' V=',
      note: blindMode ? '直流电位差 (可切 Ω 档断电测通断)' : ((nodeA === '-111' || nodeB === '-111') && Math.abs(dv) > 90 ? '负线端对地高电位，说明控制负线 -111 已断开！' : '直流电位差')
    };
  }

  /**
   * 虚拟万用表 电阻 / 通断蜂鸣档 (Ω)
   * 若回路带电 > 5V 则强制安全拦截提示断电！
   */
  function measureResistance(state, result, nodeA, nodeB, blindMode) {
    var pair = [nodeA, nodeB].sort().join('|');
    // 安全拦截: 检查是否带电 (PT100 与断电专用端子也检查)
    var va = result.testPoints[nodeA];
    var vb = result.testPoints[nodeB];
    var isLive = false;
    if (pair !== 'PE|PT100_WA') {
      var voltage = measure(result, nodeA, nodeB, true);
      if (Math.abs(voltage.value) > 5) isLive = true;
      if ((va && va.mode === 'DC' && Math.abs(va.val || 0) > 20) || (vb && vb.mode === 'DC' && Math.abs(vb.val || 0) > 20)) isLive = true;
      if (pair === 'Q4_3|Q4_4' && result.dc110.busAlive && state.breakers.Q4 && state.breakers.Q4.closed) isLive = true;
    }
    if (isLive) {
      return { mode: 'Ω', value: null, text: '⚠ LIVE!', note: '带电禁止测电阻！请先分断上游断路器(如 Q1/Q2/Q30/Q4/Q19)后再测通断。' };
    }

    // 1. KM1 线圈电阻 (正常 180Ω / 断路 OL)
    if (pair === 'KM1_A1|KM1_A2') {
      if (isOpen(state, 'KM1_COIL')) return { mode: 'Ω', value: null, text: 'OL', note: blindMode ? '电阻无穷大 (开路)' : 'KM1 线圈断路 (正常应约 180Ω)' };
      return { mode: 'Ω', value: 180.0, text: '180.0 Ω', note: '线圈绕组电阻正常' };
    }
    // 2. PT100 温度传感器 (25℃ ≈ 109.7Ω)
    if (pair === 'PE|PT100_WA') {
      if (isOpen(state, 'PT100_WA')) return { mode: 'Ω', value: null, text: 'OL', note: blindMode ? '电阻无穷大 (开路)' : 'PT100 温度传感器线断开！' };
      var rpt = 100 + 0.385 * state.controls.indoorTemp;
      return { mode: 'Ω', value: rpt, text: rpt.toFixed(1) + ' Ω', note: 'PT100 当前温度对应阻值' };
    }
    // 3. Q4 负极极 (3-4) 导通
    if (pair === 'Q4_3|Q4_4') {
      var q4Closed = state.breakers.Q4 && state.breakers.Q4.closed && !result.effectiveBreakers.Q4;
      if (!q4Closed || isOpen(state, 'BK_Q4_NEG')) return { mode: 'Ω', value: null, text: 'OL', note: blindMode ? '开路 (不导通)' : 'Q4(3-4) 内部触头断开或分闸！' };
      return { mode: 'Ω', value: 0.2, text: '0.2 Ω 🔊', note: '蜂鸣导通正常' };
    }
    // 4. N3 零排对 PE 参考
    if (pair === 'N3|PE') {
      if (isOpen(state, 'N3')) return { mode: 'Ω', value: null, text: 'OL', note: blindMode ? '开路 (阻值无穷大)' : '交流总零线 N3 已断开！' };
      var fN3 = getFault(state, 'N3');
      if (fN3 && fN3.type === 'high_r') {
        var rr = fN3.resistance || 100;
        return { mode: 'Ω', value: rr, text: rr.toFixed(1) + ' Ω', note: blindMode ? '接触电阻明显偏大！' : 'N3 零线虚接高阻！' };
      }
      return { mode: 'Ω', value: 0.1, text: '0.1 Ω 🔊', note: '零线通路蜂鸣导通' };
    }
    // 4.5 空调压力开关 FP11(187-189) / FP12(287-289) / 超温保护 FT13(63-64)
    if (pair === '187|189') {
      var fp11Trip = isOpen(state, 'FP11_SW') || isOpen(state, 'HVAC_LP1_LEAK') || isOpen(state, 'HVAC_HP1_DIRTY') || isOpen(state, 'HVAC_FILTER1_CLOG') || !result.refrigeration.sys1.hpSwitchClosed || !result.refrigeration.sys1.lpSwitchClosed;
      if (fp11Trip) return { mode: 'Ω', value: null, text: 'OL', note: blindMode ? '压力开关断开 (开路)' : 'FP11(HP1/LP1) 已断开！' };
      return { mode: 'Ω', value: 0.2, text: '0.2 Ω 🔊', note: 'FP11 压力开关闭合导通' };
    }
    if (pair === '287|289') {
      var fp12Trip = isOpen(state, 'HVAC_LP2_LEAK') || isOpen(state, 'HVAC_HP2_SW') || !result.refrigeration.sys2.hpSwitchClosed || !result.refrigeration.sys2.lpSwitchClosed;
      if (fp12Trip) return { mode: 'Ω', value: null, text: 'OL', note: blindMode ? '压力开关断开 (开路)' : 'FP12(HP2/LP2) 已断开！' };
      return { mode: 'Ω', value: 0.2, text: '0.2 Ω 🔊', note: 'FP12 压力开关闭合导通' };
    }
    if (pair === '63|64') {
      if (isOpen(state, 'HVAC_FT13_OT') || result.refrigeration.ft13Tripped) return { mode: 'Ω', value: null, text: 'OL', note: blindMode ? '保护开关断开 (开路)' : 'FT13 超温保护(70±5℃)已动作断开！' };
      return { mode: 'Ω', value: 0.2, text: '0.2 Ω 🔊', note: 'FT13 保护开关闭合导通' };
    }
    // 4.6 2号机组空调压力开关 FP21(387-389) / FP22(487-489) / 超温保护 FT23(67-68)
    if (pair === '387|389') {
      var fp21Trip = isOpen(state, 'FP21_SW') || isOpen(state, 'HVAC_LP3_LEAK') || isOpen(state, 'HVAC_HP3_DIRTY') || isOpen(state, 'HVAC_FILTER3_CLOG') || !result.refrigeration2.sys1.hpSwitchClosed || !result.refrigeration2.sys1.lpSwitchClosed;
      if (fp21Trip) return { mode: 'Ω', value: null, text: 'OL', note: blindMode ? '压力开关断开 (开路)' : 'FP21(HP3/LP3) 已断开！' };
      return { mode: 'Ω', value: 0.2, text: '0.2 Ω 🔊', note: 'FP21 压力开关闭合导通' };
    }
    if (pair === '487|489') {
      var fp22Trip = isOpen(state, 'HVAC_LP4_LEAK') || isOpen(state, 'HVAC_HP4_SW') || !result.refrigeration2.sys2.hpSwitchClosed || !result.refrigeration2.sys2.lpSwitchClosed;
      if (fp22Trip) return { mode: 'Ω', value: null, text: 'OL', note: blindMode ? '压力开关断开 (开路)' : 'FP22(HP4/LP4) 已断开！' };
      return { mode: 'Ω', value: 0.2, text: '0.2 Ω 🔊', note: 'FP22 压力开关闭合导通' };
    }
    if (pair === '67|68') {
      if (isOpen(state, 'HVAC_FT23_OT') || result.refrigeration2.ft23Tripped) return { mode: 'Ω', value: null, text: 'OL', note: blindMode ? '保护开关断开 (开路)' : 'FT23 超温保护(70±5℃)已动作断开！' };
      return { mode: 'Ω', value: 0.2, text: '0.2 Ω 🔊', note: 'FT23 保护开关闭合导通' };
    }
    // 5. 其他常规线号通断
    var shortCheck = isShort(state, 'U212') && (pair === 'N212|U212' || pair === 'PE|U212');
    if (shortCheck) return { mode: 'Ω', value: 0.0, text: '0.0 Ω 🔊', note: '警告：零电阻短路导通！' };
    if (pair === 'N7|PE' && isOpen(state, 'N7')) return { mode: 'Ω', value: null, text: 'OL', note: '开路 (不导通)' };
    if (pair === 'PE|U34' && (isOpen(state, 'U34') || !state.breakers.Q6.closed || result.effectiveBreakers.Q6)) return { mode: 'Ω', value: null, text: 'OL', note: blindMode ? '开路 (不导通)' : 'Q6 断开或 U34 开路 (不导通)' };
    if (pair === 'N31|PE' && isOpen(state, 'N31')) return { mode: 'Ω', value: null, text: 'OL', note: '集便伴热1零线 N31 开路 (不导通)' };
    if (pair === 'N32|PE' && isOpen(state, 'N32')) return { mode: 'Ω', value: null, text: 'OL', note: '集便伴热2零线 N32 开路 (不导通)' };
    if (pair === '-111|PE' && isOpen(state, '-111')) return { mode: 'Ω', value: null, text: 'OL', note: '开路 (不导通)' };
    if (pair === '-112|PE' && isOpen(state, '-112')) return { mode: 'Ω', value: null, text: 'OL', note: '空调控制负线 -112 开路 (不导通)' };
    if (pair === '-48V|PE' && isOpen(state, '-48V')) return { mode: 'Ω', value: null, text: 'OL', note: '尾灯负线 -48V 开路 (不导通)' };
    if (pair === '-48V1|PE' && isOpen(state, '-48V1')) return { mode: 'Ω', value: null, text: 'OL', note: '列尾负线 -48V1 开路 (不导通)' };
    if (pair === 'AGND|PE' && isOpen(state, 'AGND')) return { mode: 'Ω', value: null, text: 'OL', note: '模拟量地线 AGND 开路 (不导通)' };
    if (pair === '+12V|PE' && isOpen(state, '+12V')) return { mode: 'Ω', value: null, text: 'OL', note: '+12V 传感器电源线开路 (不导通)' };
    if (pair === '-12V|PE' && isOpen(state, '-12V')) return { mode: 'Ω', value: null, text: 'OL', note: '-12V 传感器电源线开路 (不导通)' };
    if (pair === '+600|PE' && isGround(state, '+600')) return { mode: 'Ω', value: 0.3, text: '0.3 Ω 🔊', note: '对地低阻 (绝缘严重不良)!' };
    if (pair === '+615|PE') {
      if (isOpen(state, 'DR15_INSUL')) return { mode: 'Ω', value: 0.3, text: '0.3 Ω 🔊', note: blindMode ? '对地低阻 (绝缘严重不良)!' : 'DR15 加热片绝缘击穿对地漏电 (<0.05MΩ)!' };
      return { mode: 'Ω', value: null, text: 'OL', note: 'DR15 客室电热I对车体绝缘正常' };
    }
    if (pair === '+616|PE') {
      if (isOpen(state, 'DR16_INSUL')) return { mode: 'Ω', value: 0.3, text: '0.3 Ω 🔊', note: blindMode ? '对地低阻 (绝缘严重不良)!' : 'DR16 加热片绝缘击穿对地漏电 (<0.05MΩ)!' };
      return { mode: 'Ω', value: null, text: 'OL', note: 'DR16 客室电热II对车体绝缘正常' };
    }

    return { mode: 'Ω', value: 0.4, text: '0.4 Ω 🔊', note: '导通正常 (提示：可选择 N3/PE、Q4_3/Q4_4、KM1_A1/A2、PT100_WA/PE 精确测阻)' };
  }

  TKDG.engine = {
    createDefaultState: createDefaultState,
    solve: solve,
    measure: measure,
    measureResistance: measureResistance,
    complex: { c: c, abs: cAbs, ang: cAng }
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TKDG.engine;
  }
})(typeof window !== 'undefined' ? window : globalThis);
