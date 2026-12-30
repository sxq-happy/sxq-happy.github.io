/**
 * TKDG-1T2-29(硬座) 交互式 SVG 原理图与三相电压矢量图渲染器
 * 统一 viewBox: 0 0 900 560 — 严格防遮挡排版 (7个视图)
 */
(function (root) {
  'use strict';

  var TKDG = (root.TKDG = root.TKDG || {});
  var data = TKDG.data;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function wireVisual(wireId, result, blindMode) {
    var w = data.WIRE_MAP[wireId] || { label: wireId, type: 'signal', name: wireId };
    var st = (result && result.wireStatus && result.wireStatus[wireId]) || { energized: false, fault: 'normal', voltageLabel: '', danger: false };
    var color = '#475569';
    var dash = '';
    var cls = 'wire-line';

    if (!blindMode && st.fault === 'open') {
      color = '#ef4444';
      dash = '6 5';
    } else if (!blindMode && st.fault === 'high_r') {
      color = '#f59e0b';
      dash = '3 3';
      cls += ' wire-danger-pulse';
    } else if (!blindMode && (st.fault === 'ground' || st.fault === 'short')) {
      color = '#ff2e63';
      cls += ' wire-danger-pulse';
    } else if (!blindMode && st.danger) {
      color = '#fb923c';
      cls += ' wire-danger-pulse';
    } else if (st.energized) {
      switch (w.type) {
        case 'live_dc': color = '#ef4444'; break;
        case 'negative': color = '#3b82f6'; break;
        case 'neutral': color = '#38bdf8'; break;
        case 'phase_u': color = '#facc15'; break;
        case 'phase_v': color = '#22c55e'; break;
        case 'phase_w': color = '#f87171'; break;
        case 'interlock': color = '#fb923c'; break;
        case 'signal': color = '#c084fc'; break;
        case 'sensor': color = '#2dd4bf'; break;
        default: color = '#94a3b8';
      }
    }
    return { w: w, st: st, color: color, dash: dash, cls: cls };
  }

  var _blindMode = false;

  /**
   * 绘制可点击交互导线
   * opts.showVolt: true 时将电压合并到同侧单行，避免文字落到导线上
   * opts.labelSide: 'above' | 'below'
   */
  function drawWire(wireId, pts, result, opts) {
    opts = opts || {};
    var v = wireVisual(wireId, result, _blindMode);
    var d = pts.map(function (p, i) { return (i === 0 ? 'M' : 'L') + p[0] + ' ' + p[1]; }).join(' ');
    var width = opts.width || 2.8;
    var dashAttr = v.dash ? ' stroke-dasharray="' + v.dash + '"' : '';

    var lx = opts.lx != null ? opts.lx : (pts[0][0] + pts[pts.length - 1][0]) / 2;
    var ly = opts.ly != null ? opts.ly : (pts[0][1] + pts[pts.length - 1][1]) / 2 - 8;
    var anchor = opts.anchor || 'middle';

    // 计算断口或虚接标记位置
    var midIdx = Math.floor(pts.length / 2);
    var mx = opts.mx != null ? opts.mx : (pts[midIdx - 1][0] + pts[midIdx][0]) / 2;
    var my = opts.my != null ? opts.my : (pts[midIdx - 1][1] + pts[midIdx][1]) / 2;

    var marker = '';
    if (!_blindMode) {
      if (v.st.fault === 'open') {
        marker = '<g transform="translate(' + mx + ',' + my + ')">'
          + '<circle r="9" fill="#2a0b10" stroke="#ef4444" stroke-width="1.6"/>'
          + '<path d="M-4,-4 L4,4 M4,-4 L-4,4" stroke="#fca5a5" stroke-width="2"/>'
          + '</g>';
      } else if (v.st.fault === 'high_r') {
        var rTxt = (v.st.faultObj && v.st.faultObj.resistance) ? v.st.faultObj.resistance + 'Ω' : '虚接';
        marker = '<g transform="translate(' + mx + ',' + my + ')">'
          + '<rect x="-18" y="-8" width="36" height="16" rx="4" fill="#332208" stroke="#f59e0b" stroke-width="1.5"/>'
          + '<text y="3.5" text-anchor="middle" fill="#fde68a" font-size="9" font-family="monospace">' + esc(rTxt) + '</text>'
          + '</g>';
      } else if (v.st.fault === 'ground') {
        marker = '<g transform="translate(' + mx + ',' + my + ')">'
          + '<circle r="10" fill="#2e0a16" stroke="#ff2e63" stroke-width="1.6"/>'
          + '<path d="M0,-6 L0,1 M-6,1 L6,1 M-4,4 L4,4 M-2,7 L2,7" stroke="#fda4af" stroke-width="1.4"/>'
          + '</g>';
      } else if (v.st.fault === 'short') {
        marker = '<g transform="translate(' + mx + ',' + my + ')">'
          + '<circle r="10" fill="#3b0712" stroke="#ff2e63" stroke-width="1.8"/>'
          + '<path d="M-2,-6 L2,-1 L-1,-1 L2,6 L-3,0 L0,0 Z" fill="#fde047"/>'
          + '</g>';
      }
    }

    var labelTxt = v.w.label;
    if (!_blindMode && opts.showVolt && v.st.voltageLabel) {
      labelTxt += ' · ' + v.st.voltageLabel;
    }

    var titleTxt = _blindMode
      ? (v.w.label + ' · ' + v.w.name + ' — 点击设定故障')
      : (v.w.label + ' · ' + v.w.name + ' [' + v.st.voltageLabel + '] — 点击设定故障');

    return '<g class="wire-group" data-wire-id="' + esc(wireId) + '">'
      + '<title>' + esc(titleTxt) + '</title>'
      + '<path class="wire-hit" d="' + d + '"/>'
      + '<path class="' + v.cls + '" d="' + d + '" stroke="' + v.color + '" stroke-width="' + width + '"' + dashAttr + '/>'
      + (opts.hideLabel ? '' : '<text class="wire-label wire-tag" x="' + lx + '" y="' + ly + '" text-anchor="' + anchor + '" fill="' + (!_blindMode && v.st.fault !== 'normal' ? '#fca5a5' : v.color) + '">' + esc(labelTxt) + '</text>')
      + marker
      + '</g>';
  }

  function drawBox(x, y, w, h, title, sub, stateCls, rx) {
    return '<g>'
      + '<rect class="comp-box ' + (stateCls || '') + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (rx || 6) + '"/>'
      + '<text class="comp-title" x="' + (x + w / 2) + '" y="' + (y + h / 2 + (sub ? -3 : 4)) + '" text-anchor="middle">' + esc(title) + '</text>'
      + (sub ? '<text class="comp-sub" x="' + (x + w / 2) + '" y="' + (y + h / 2 + 13) + '" text-anchor="middle">' + esc(sub) + '</text>' : '')
      + '</g>';
  }

  function drawBreaker(id, x, y, state, result, opts) {
    opts = opts || {};
    var b = data.BREAKERS[id];
    var on = state.breakers[id] && state.breakers[id].closed && !(result.effectiveBreakers[id]);
    var trip = !!(result.effectiveBreakers[id]);
    var col = trip ? '#ef4444' : (on ? '#22c55e' : '#64748b');
    var topLbl = id + (trip ? ' 跳' : '');
    var labelPos = opts.labelPos || 'tb';
    var lblSvg = '';
    if (labelPos === 'left') {
      lblSvg = '<text class="probe-label" x="-30" y="-1" text-anchor="end">' + esc(topLbl) + '</text>'
        + (b ? '<text class="probe-label" x="-30" y="11" text-anchor="end" style="font-size:8.5px;fill:#94a3b8;">' + esc(b.rating) + '</text>' : '');
    } else if (labelPos === 'right') {
      lblSvg = '<text class="probe-label" x="30" y="-1" text-anchor="start">' + esc(topLbl) + '</text>'
        + (b ? '<text class="probe-label" x="30" y="11" text-anchor="start" style="font-size:8.5px;fill:#94a3b8;">' + esc(b.rating) + '</text>' : '');
    } else {
      lblSvg = '<text class="probe-label" y="-19" text-anchor="middle">' + esc(topLbl) + '</text>'
        + (b ? '<text class="probe-label" y="25" text-anchor="middle" style="font-size:8.5px;fill:#94a3b8;">' + esc(b.rating) + '</text>' : '');
    }
    return '<g class="probe-node" data-breaker-id="' + esc(id) + '" transform="translate(' + x + ',' + y + ')">'
      + '<rect x="-25" y="-14" width="50" height="28" rx="4" fill="' + (trip ? '#2e0d12' : '#0f172a') + '" stroke="' + col + '" stroke-width="1.6"/>'
      + '<line x1="-10" y1="0" x2="10" y2="' + (on ? '0' : '-7') + '" stroke="' + col + '" stroke-width="2.2"/>'
      + lblSvg
      + '</g>';
  }

  /**
   * 绘制万用表表笔测点
   * labelDir: 'top' | 'bottom' | 'left' | 'right'
   */
  function drawProbePoint(id, x, y, label, selectedProbes, labelDir) {
    var isA = selectedProbes && selectedProbes.a === id;
    var isB = selectedProbes && selectedProbes.b === id;
    var fill = isA ? '#ef4444' : (isB ? '#e2e8f0' : '#0f172a');
    var stroke = isA ? '#fca5a5' : (isB ? '#94a3b8' : '#38bdf8');
    var dir = labelDir || 'top';
    var tx = 0, ty = -10, anchor = 'middle';
    if (dir === 'bottom') { tx = 0; ty = 17; anchor = 'middle'; }
    else if (dir === 'left') { tx = -10; ty = 3.5; anchor = 'end'; }
    else if (dir === 'right') { tx = 10; ty = 3.5; anchor = 'start'; }

    return '<g class="probe-node" data-probe-id="' + esc(id) + '" transform="translate(' + x + ',' + y + ')">'
      + '<circle r="' + (isA || isB ? 6.5 : 4.5) + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="1.8"/>'
      + (label ? '<text class="probe-label" x="' + tx + '" y="' + ty + '" text-anchor="' + anchor + '">' + esc(label) + '</text>' : '')
      + '</g>';
  }

  function drawZoneTitle(title) {
    return '<text x="20" y="30" fill="#e2e8f0" font-size="14" font-weight="700">' + esc(title) + '</text>';
  }

  // ==================== 视图 1: 全柜总览 ====================
  function renderOverview(state, result) {
    var s = '';
    s += drawZoneTitle('综合控制柜 — 全系统供电拓扑总览');

    // DC600V 输入
    s += drawBox(28, 78, 126, 66, 'I/II路供电', 'DLC1 / DLC2 DC600V', result.dc600.l1InOk || result.dc600.l2InOk ? 'on' : 'fault');
    s += drawWire('+601', [[154, 96], [234, 96]], result, { lx: 194, ly: 88, showVolt: true });
    s += drawWire('-601', [[154, 128], [234, 128]], result, { lx: 194, ly: 144 });
    s += drawBox(234, 78, 126, 66, 'KM1 / KM2', result.dc600.sourceLabel, result.dc600.busOk ? 'on' : 'fault');

    // 主母线 -> Q3 车下电源箱总开关 -> NBQ1 / NBQ2 / CDQ (原图 2B)
    s += drawWire('+600', [[360, 96], [392, 96]], result, { lx: 376, ly: 86, showVolt: false });
    s += drawWire('-600', [[360, 128], [392, 128]], result, { lx: 376, ly: 146 });
    s += drawBreaker('Q3', 418, 112, state, result);
    // Q3 下口 +603/-603 同时馈送 NBQ1、NBQ2 与 CDQ 充电机
    s += drawWire('+603', [[444, 100], [492, 100]], result, { hideLabel: true });
    s += '<path d="M466,100 L466,204 L492,204" fill="none" stroke="' + wireVisual('+603', result).color + '" stroke-width="2.6"/>';
    s += '<path d="M466,204 L466,266 L94,266 L94,286" fill="none" stroke="' + wireVisual('+603', result).color + '" stroke-width="2.4"/>';
    s += '<text class="wire-label wire-tag" x="262" y="258" text-anchor="middle" fill="' + wireVisual('+603', result).color + '">+603</text>';
    s += '<path d="M444,124 L454,124 L454,226 L492,226" fill="none" stroke="' + wireVisual('-603', result).color + '" stroke-width="2.2"/>';
    s += '<path d="M454,124 L492,124" fill="none" stroke="' + wireVisual('-603', result).color + '" stroke-width="2.2"/>';

    // 绝缘监测
    s += drawBox(234, 186, 156, 56, 'JK8 / JYJC 绝缘检测', '漏流 ' + result.dc600.leakCurrentMa.toFixed(1) + 'mA', result.dc600.insulFault ? 'fault' : 'on');
    s += drawWire('+118', [[297, 144], [297, 186]], result, { lx: 306, ly: 168, anchor: 'start' });
    s += drawWire('200', [[234, 214], [154, 214]], result, { lx: 194, ly: 206 });
    s += drawBox(28, 190, 126, 48, 'HL5 绝缘故障灯', result.hl.HL5 === 'red' ? '红灯报警!' : '正常熄灭', result.hl.HL5 === 'red' ? 'fault' : '');

    // NBQ1 & NBQ2 (受 Q3 车下电源箱总开关及 Q35 控制电源约束，使用 result 求解结果)
    s += drawBox(492, 78, 134, 62, '逆变器 NBQ1', 'AC380V → 机组1', result.dc600.nbq1Alive ? 'on' : 'fault');
    s += drawWire('U1', [[626, 109], [708, 109]], result, { lx: 667, ly: 100, showVolt: true });
    s += drawBox(708, 74, 164, 70, '空调机组1 (Q11)', result.plc.hvacLabel, result.hvac.comp11Fault ? 'fault' : (result.hvac.compStatus.m11 ? 'on' : ''));

    s += drawBox(492, 180, 134, 64, '逆变器 NBQ2', 'AC380V → 机组2/隔离变', result.dc600.nbq2Alive ? 'on' : 'fault');
    s += drawWire('U2', [[626, 212], [708, 212]], result, { lx: 667, ly: 203, showVolt: true });
    s += drawBox(708, 178, 164, 68, '空调机组2 (Q21)', result.hvac.compStatus.m21 ? '运行中' : '待机/停机', result.hvac.compStatus.m21 ? 'on' : '');

    // 隔离变压器与三相四线零线网 (标题右上角避开 V2 竖线)
    s += '<rect x="476" y="278" width="400" height="156" rx="8" fill="rgba(56,189,248,0.06)" stroke="#38bdf8" stroke-dasharray="5 4"/>';
    s += '<text x="862" y="298" text-anchor="end" fill="#7dd3fc" font-size="11" font-weight="700">核心零线网：隔离变压器二次侧三相四线 (U3/V3/W3/N3)</text>';
    s += drawWire('V2', [[548, 244], [548, 316]], result, { lx: 538, ly: 268, anchor: 'end' });
    s += drawBox(490, 316, 118, 98, '隔离变压器', 'Y/Y0  380/220V', result.acNeutral.sourceOk ? 'on' : 'fault');
    s += drawWire('U3', [[608, 330], [708, 330]], result, { lx: 658, ly: 323 });
    s += drawWire('V3', [[608, 353], [708, 353]], result, { lx: 658, ly: 346 });
    s += drawWire('W3', [[608, 376], [708, 376]], result, { lx: 658, ly: 369 });
    s += drawWire('N3', [[608, 400], [708, 400]], result, { lx: 658, ly: 418, width: 3.4, showVolt: true });
    var n3BoxCls = result.acNeutral.status !== 'normal' ? 'fault' : (result.acNeutral.sourceOk ? 'on' : '');
    s += drawBox(708, 316, 156, 98, '排风机/伴热1/2', 'U:' + result.acNeutral.vU.toFixed(0) + ' V:' + result.acNeutral.vV.toFixed(0) + ' W:' + result.acNeutral.vW.toFixed(0) + 'V', n3BoxCls);

    // 充电机 CDQ / DC110V 控制 / PLC
    s += drawBox(28, 286, 132, 74, '充电机 CDQ', '蓄电池 ' + result.dc110.voltage.toFixed(1) + 'V', result.dc110.cdqRunning ? 'on' : 'warn');
    s += drawWire('+111', [[160, 308], [244, 308]], result, { lx: 202, ly: 300 });
    s += drawWire('-111', [[160, 338], [244, 338]], result, { lx: 202, ly: 356, width: 3.4 });
    s += drawBox(244, 286, 146, 74, 'DC110V 控制母线', 'Q19/Q4/SA1/SA2', result.dc110.ctrl111Alive ? 'on' : 'fault');
    s += drawWire('+112', [[390, 326], [420, 326], [420, 466], [490, 466]], result, { lx: 454, ly: 458 });
    s += drawWire('-112', [[390, 344], [406, 344], [406, 496], [490, 496]], result, { lx: 454, ly: 514, width: 3.2 });
    s += drawBox(490, 456, 166, 56, '空调控制回路', 'KA3/KA4/KM11~29', result.dc110.hvacCtrlAlive ? 'on' : 'fault');

    // DY1 与 PLC1/PLC2
    s += drawBox(28, 412, 136, 62, '电源模块 DY1', 'DC110V → ±12/24V', result.plc.alive ? 'on' : 'fault');
    s += drawWire('-24V', [[164, 443], [244, 443]], result, { lx: 204, ly: 435, width: 3 });
    s += drawBox(244, 412, 146, 62, 'SA1/SA2 & HL1~6', '允许: ' + (result.dc600.km3Energized ? 'ON' : 'OFF'), result.dc600.km3Energized ? 'on' : 'warn');
    s += drawBox(708, 456, 164, 56, 'PLC1 / PLC2 & HMI', result.plc.alive ? '在线运行' : '离线黑屏!', result.plc.alive ? 'on' : 'fault');
    s += drawWire('PT100_WA', [[708, 484], [656, 484]], result, { lx: 682, ly: 474 });

    // 测试点 (导线已有同名标签，去掉重复文本避免重叠)
    s += drawProbePoint('+600', 376, 96, '', state._probes, 'top');
    s += drawProbePoint('N3', 686, 400, '', state._probes, 'bottom');
    s += drawProbePoint('-111', 216, 338, '', state._probes, 'bottom');
    s += drawProbePoint('PE', 44, 524, 'PE地', state._probes, 'right');

    return { vb: '0 0 900 560', svg: s };
  }

  // ==================== 视图 2: DC600V 主供电与绝缘 (1A-3B) ====================
  function renderDc600(state, result) {
    var s = '';
    s += drawZoneTitle('DC600V 主供电、接触器互锁与绝缘监测回路', '原图区域 1A–3B / DLC1·DLC2·Q1·Q2·Q3·KM1·KM2·FU5·FU6·JK8·JYJC');

    s += drawBox(28, 102, 98, 76, 'DLC1', 'I路 ' + state.controls.vLine1 + 'V', result.dc600.l1InOk ? 'on' : 'fault');
    s += drawBox(28, 224, 98, 76, 'DLC2', 'II路 ' + state.controls.vLine2 + 'V', result.dc600.l2InOk ? 'on' : 'fault');

    s += drawWire('+601', [[126, 122], [216, 122]], result, { lx: 171, ly: 113, showVolt: true });
    s += drawWire('-601', [[126, 158], [216, 158]], result, { lx: 171, ly: 175 });
    s += drawBreaker('Q1', 242, 140, state, result);
    s += drawWire('+611', [[268, 122], [368, 122]], result, { lx: 318, ly: 143, showVolt: true });
    s += drawWire('-611', [[268, 158], [368, 158]], result, { lx: 318, ly: 175 });
    s += '<g class="wire-group" data-wire-id="KM1_COIL"><title>KM1 I路主接触器 — 点击设定线圈断路/粘连/反馈故障</title>';
    s += drawBox(368, 104, 88, 72, 'KM1', result.dc600.km1On ? '吸合' : '释放', result.dc600.km1On ? 'on' : '');
    s += '</g>';

    // FU5/FU6 实线接入 +611/+621 分支 (原图 2A)
    s += '<line x1="322" y1="122" x2="322" y2="94" stroke="' + wireVisual('+611', result).color + '" stroke-width="1.6"/>';
    s += '<g class="wire-group" data-wire-id="FU5_FUSE"><title>FU5(1A) I路电压测量保险 (+610→JK1 A1) — 点击设定熔断</title>';
    s += drawBox(284, 62, 78, 32, 'FU5(1A)', 'I路测压', result.wireStatus.FU5_FUSE && result.wireStatus.FU5_FUSE.fault === 'open' ? 'warn' : '', 4);
    s += '</g>';
    s += '<line x1="322" y1="244" x2="322" y2="314" stroke="' + wireVisual('+621', result).color + '" stroke-width="1.6"/>';
    s += '<g class="wire-group" data-wire-id="FU6_FUSE"><title>FU6(1A) II路电压测量保险 (+620→JK2 A2) — 点击设定熔断</title>';
    s += drawBox(284, 314, 78, 32, 'FU6(1A)', 'II路测压', result.wireStatus.FU6_FUSE && result.wireStatus.FU6_FUSE.fault === 'open' ? 'warn' : '', 4);
    s += '</g>';

    s += drawWire('+602', [[126, 244], [216, 244]], result, { lx: 171, ly: 235, showVolt: true });
    s += drawWire('-602', [[126, 280], [216, 280]], result, { lx: 171, ly: 297 });
    s += drawBreaker('Q2', 242, 262, state, result);
    s += drawWire('+621', [[268, 244], [368, 244]], result, { lx: 318, ly: 235, showVolt: true });
    s += drawWire('-621', [[268, 280], [368, 280]], result, { lx: 296, ly: 297 });
    s += drawBox(368, 226, 88, 72, 'KM2', result.dc600.km2On ? '吸合' : '释放', result.dc600.km2On ? 'on' : '');

    // 汇流母线 +600 / -600
    s += drawWire('+600', [[456, 122], [548, 122], [548, 244], [456, 244]], result, { lx: 502, ly: 112, width: 3.5, showVolt: true });
    s += drawWire('-600', [[456, 158], [514, 158], [514, 280], [456, 280]], result, { lx: 486, ly: 175, anchor: 'end', width: 3.5 });

    // 分支: Q3 车下电源箱总开关(原图 2B: +631/-631 → Q3 → +603/-603 → NBQ1/NBQ2/CDQ)
    s += drawWire('+631', [[548, 122], [634, 122]], result, { lx: 590, ly: 113 });
    s += drawWire('-631', [[514, 158], [634, 158]], result, { lx: 590, ly: 175 });
    s += drawBreaker('Q3', 660, 140, state, result);
    s += drawWire('+603', [[686, 122], [724, 122]], result, { lx: 705, ly: 113 });
    s += drawWire('-603', [[686, 158], [724, 158]], result, { lx: 705, ly: 175 });
    s += drawBox(724, 112, 146, 56, 'NBQ1/NBQ2/CDQ', result.dc110.cdqRunning ? '车下箱运行中' : '停机/失电', result.dc110.cdqRunning ? 'on' : 'warn');

    s += '<line x1="548" y1="244" x2="548" y2="338" stroke="' + wireVisual('+600', result).color + '" stroke-width="3"/>';
    s += '<line x1="514" y1="280" x2="514" y2="382" stroke="' + wireVisual('-600', result).color + '" stroke-width="3"/>';

    // 客室电热I: +600 -> FU1(32A) -> +605 -> Q15 -> KM8 -> DR15
    var fu1On = state.breakers.FU1 && state.breakers.FU1.closed && !result.effectiveBreakers.FU1;
    var fu1Col = fu1On ? '#60a5fa' : '#ef4444';
    s += '<g class="probe-node" data-breaker-id="FU1"><title>FU1(32A) 电热I熔断器 — 点击分合</title>';
    s += '<rect x="558" y="232" width="32" height="24" rx="3" fill="#0f172a" stroke="' + fu1Col + '" stroke-width="1.3"/>';
    s += '<text x="574" y="247" text-anchor="middle" fill="' + (fu1On ? '#bae6fd' : '#fca5a5') + '" font-size="8.5" font-family="monospace">FU1</text></g>';
    s += drawWire('+605', [[590, 244], [612, 244]], result, { hideLabel: true });
    s += drawBreaker('Q15', 638, 244, state, result);
    s += '<rect x="674" y="231" width="34" height="26" rx="3" fill="' + (result.hvac.compStatus.dr15 ? '#271c0d' : '#0f172a') + '" stroke="' + (result.hvac.compStatus.dr15 ? '#f59e0b' : '#475569') + '" stroke-width="1.3"/>';
    s += '<text x="691" y="247" text-anchor="middle" fill="#e2e8f0" font-size="8.5" font-family="monospace">KM8</text>';
    s += drawWire('+615', [[708, 244], [736, 244]], result, { hideLabel: true });
    var h15 = (result.heaters && result.heaters.dr15) || {};
    var h15Sub = h15.insulActive ? '绝缘漏电 135mA!' : (h15.openFault ? '加热片烧坏!' : (h15.running ? '加热中 15.0A' : '未投入'));
    var h15Cls = h15.insulActive ? 'fault' : (h15.openFault ? 'warn' : (h15.running ? 'warn' : ''));
    s += '<g class="wire-group" data-wire-id="DR15_INSUL"><title>DR15 客室电热I (LT DC600V 225W / Tf150℃) — 点击设绝缘不良或烧坏</title>';
    s += drawBox(736, 218, 134, 52, 'DR15 客室电热I', h15Sub, h15Cls);
    s += '</g>';
    s += drawWire('-615', [[803, 270], [803, 286], [514, 286]], result, { lx: 698, ly: 302 });

    // 客室电热II: +600 -> FU2(32A) -> +606 -> Q16 -> KM9 -> DR16
    var fu2On = state.breakers.FU2 && state.breakers.FU2.closed && !result.effectiveBreakers.FU2;
    var fu2Col = fu2On ? '#60a5fa' : '#ef4444';
    s += '<g class="probe-node" data-breaker-id="FU2"><title>FU2(32A) 电热II熔断器 — 点击分合</title>';
    s += '<rect x="558" y="326" width="32" height="24" rx="3" fill="#0f172a" stroke="' + fu2Col + '" stroke-width="1.3"/>';
    s += '<text x="574" y="341" text-anchor="middle" fill="' + (fu2On ? '#bae6fd' : '#fca5a5') + '" font-size="8.5" font-family="monospace">FU2</text></g>';
    s += drawWire('+606', [[590, 338], [612, 338]], result, { hideLabel: true });
    s += drawBreaker('Q16', 638, 338, state, result);
    s += '<rect x="674" y="325" width="34" height="26" rx="3" fill="' + (result.hvac.compStatus.dr16 ? '#271c0d' : '#0f172a') + '" stroke="' + (result.hvac.compStatus.dr16 ? '#f59e0b' : '#475569') + '" stroke-width="1.3"/>';
    s += '<text x="691" y="341" text-anchor="middle" fill="#e2e8f0" font-size="8.5" font-family="monospace">KM9</text>';
    s += drawWire('+616', [[708, 338], [736, 338]], result, { hideLabel: true });
    var h16 = (result.heaters && result.heaters.dr16) || {};
    var h16Sub = h16.insulActive ? '绝缘漏电 135mA!' : (h16.openFault ? '加热片烧坏!' : (h16.running ? '加热中 15.0A' : '未投入'));
    var h16Cls = h16.insulActive ? 'fault' : (h16.openFault ? 'warn' : (h16.running ? 'warn' : ''));
    s += '<g class="wire-group" data-wire-id="DR16_INSUL"><title>DR16 客室电热II (LT DC600V 225W / Tf150℃) — 点击设绝缘不良或烧坏</title>';
    s += drawBox(736, 312, 134, 52, 'DR16 客室电热II', h16Sub, h16Cls);
    s += '</g>';
    s += drawWire('-616', [[803, 364], [803, 382], [514, 382]], result, { lx: 698, ly: 398 });

    // 绝缘检测 JK8 / JYJC / SB1 / +118
    s += '<rect x="28" y="380" width="460" height="148" rx="8" fill="rgba(239,68,68,0.05)" stroke="#475569" stroke-dasharray="4 4"/>';
    s += '<text x="44" y="402" fill="#fca5a5" font-size="11" font-weight="700">DC600V 绝缘监测 (说明: +118线穿过JK8缠绕6匝)</text>';
    s += drawBox(50, 424, 140, 72, 'JK8 漏电流传感器', '正对地 ' + result.dc600.vPosToPE.toFixed(0) + 'V', result.dc600.insulFault ? 'fault' : 'on');
    s += drawWire('+118', [[190, 446], [288, 446]], result, { lx: 239, ly: 438 });
    s += drawBox(288, 424, 176, 72, 'JYJC 绝缘检测装置', '漏流 ' + result.dc600.leakCurrentMa.toFixed(1) + 'mA', result.dc600.insulFault ? 'fault' : 'on');
    s += drawWire('200', [[376, 496], [376, 514], [120, 514], [120, 496]], result, { lx: 248, ly: 509 });

    s += drawProbePoint('+600', 548, 122, '', state._probes, 'top');
    s += drawProbePoint('-600', 514, 158, '', state._probes, 'bottom');
    s += drawProbePoint('PE', 44, 544, 'PE地', state._probes, 'right');

    return { vb: '0 0 900 560', svg: s };
  }

  // ==================== 视图 3: AC380V/220V 三相四线与零线网 (核心视图!) ====================
  function renderAcNeutral(state, result) {
    var an = result.acNeutral;
    var s = '';
    s += drawZoneTitle('AC220V 三相四线零线网与单相交流回路');

    // VN 漂移实时信息框 (移至顶部右侧空白区，绝不被任何竖线穿过!)
    var nBadgeCol = _blindMode ? '#38bdf8' : (an.status === 'open' ? '#ef4444' : (an.status === 'high_r' ? '#f59e0b' : '#38bdf8'));
    s += '<rect x="526" y="56" width="346" height="44" rx="6" fill="rgba(15,23,42,0.92)" stroke="' + nBadgeCol + '" stroke-width="1.5"/>';
    s += '<text x="540" y="74" fill="' + nBadgeCol + '" font-size="11" font-weight="700" font-family="monospace">' + (_blindMode ? '标记已隐藏：请用万用表测量各相与零线' : ('VN偏移 = ' + an.vNMag.toFixed(1) + 'V ∠' + an.vNAng.toFixed(0) + '°  |  IN = ' + an.iN.toFixed(2) + 'A')) + '</text>';
    s += '<text x="540" y="91" fill="#cbd5e1" font-size="10" font-family="monospace">' + (_blindMode ? '测点: U3/V3/W3/N3/N7/U212/N212/PE (支持V/Ω档)' : ('实测: U=' + an.vU.toFixed(1) + 'V   V=' + an.vV.toFixed(1) + 'V   W=' + an.vW.toFixed(1) + 'V')) + '</text>';

    // 逆变器2 -> 隔离变压器
    s += drawBox(24, 118, 112, 114, '逆变器 NBQ2', 'DC600→AC380V', an.sourceOk ? 'on' : 'fault');
    s += drawWire('U2', [[136, 138], [214, 138]], result, { lx: 154, ly: 130 });
    s += drawWire('V2', [[136, 174], [214, 174]], result, { lx: 154, ly: 166 });
    s += drawWire('W2', [[136, 210], [214, 210]], result, { lx: 154, ly: 202 });

    s += drawBox(214, 114, 116, 152, '隔离变压器', '二次星形带N3', an.sourceOk ? 'on' : 'fault');

    // 三相四线主母线 (x: 330 -> 860)
    s += drawWire('U3', [[330, 136], [860, 136]], result, { lx: 430, ly: 128, width: 3.2, showVolt: true });
    s += drawWire('V3', [[330, 174], [860, 174]], result, { lx: 430, ly: 166, width: 3.2, showVolt: true });
    s += drawWire('W3', [[330, 212], [860, 212]], result, { lx: 430, ly: 204, width: 3.2, showVolt: true });
    s += drawWire('N3', [[330, 252], [860, 252]], result, { lx: 410, ly: 270, mx: 468, my: 252, width: 4.4, showVolt: true });

    // 支路 1: 排风机 PFJ (Q5 2极空开: U3->U7 与 N3->N7 均穿过 Q5! 原图 2D)
    s += '<line x1="522" y1="136" x2="522" y2="334" stroke="' + wireVisual('U3', result).color + '" stroke-width="2.6"/>';
    s += '<line x1="546" y1="252" x2="546" y2="334" stroke="' + wireVisual('N3', result).color + '" stroke-width="3"/>';
    s += drawBreaker('Q5', 534, 348, state, result, { labelPos: 'left' });
    s += drawWire('U7', [[522, 362], [522, 424]], result, { lx: 514, ly: 400, anchor: 'end', width: 2.6 });
    s += drawWire('N7', [[546, 362], [546, 424]], result, { lx: 556, ly: 400, anchor: 'start', width: 2.8 });
    s += drawBox(484, 424, 114, 60, '排风机 PFJ', an.pfjRunning ? '运行 (220V)' : (an.pfjN7Voltage > 50 ? '停转! N7=220V' : '停机'), an.pfjN7Voltage > 50 ? 'warn' : (an.pfjRunning ? 'on' : ''));

    // 支路 2: 集便伴热1 (Q17 4极空开: U3/V3/W3/N3 全部穿过 Q17! 原图 2D)
    s += '<line x1="656" y1="136" x2="656" y2="334" stroke="' + wireVisual('U3', result).color + '" stroke-width="2.2"/>';
    s += '<line x1="668" y1="174" x2="668" y2="334" stroke="' + wireVisual('V3', result).color + '" stroke-width="2.2"/>';
    s += '<line x1="680" y1="212" x2="680" y2="334" stroke="' + wireVisual('W3', result).color + '" stroke-width="2.2"/>';
    s += '<line x1="692" y1="252" x2="692" y2="334" stroke="' + wireVisual('N3', result).color + '" stroke-width="2.8"/>';
    s += drawBreaker('Q17', 674, 348, state, result, { labelPos: 'left' });
    s += drawWire('U31', [[656, 362], [656, 424]], result, { hideLabel: true, width: 2.2 });
    s += drawWire('V31', [[668, 362], [668, 424]], result, { hideLabel: true, width: 2.2 });
    s += drawWire('W31', [[680, 362], [680, 424]], result, { hideLabel: true, width: 2.2 });
    s += drawWire('N31', [[692, 362], [692, 424]], result, { lx: 700, ly: 400, anchor: 'start', width: 2.6 });
    var bh1Cls = (an.vU > 280 || an.vV > 280 || an.vW > 280) ? 'fault' : ((result.wireStatus.N31 && result.wireStatus.N31.fault === 'open') ? 'warn' : ((an.sourceOk && an.q17On) ? 'on' : ''));
    s += drawBox(624, 424, 114, 60, '集便伴热1', 'U31~W31 / N31', bh1Cls);

    // 支路 3: 集便伴热2 (Q22 4极空开: U3/V3/W3/N3 全部穿过 Q22! 原图 2D)
    s += '<line x1="796" y1="136" x2="796" y2="334" stroke="' + wireVisual('U3', result).color + '" stroke-width="2.2"/>';
    s += '<line x1="808" y1="174" x2="808" y2="334" stroke="' + wireVisual('V3', result).color + '" stroke-width="2.2"/>';
    s += '<line x1="820" y1="212" x2="820" y2="334" stroke="' + wireVisual('W3', result).color + '" stroke-width="2.2"/>';
    s += '<line x1="832" y1="252" x2="832" y2="334" stroke="' + wireVisual('N3', result).color + '" stroke-width="2.8"/>';
    s += drawBreaker('Q22', 814, 348, state, result, { labelPos: 'left' });
    s += drawWire('U32', [[796, 362], [796, 424]], result, { hideLabel: true, width: 2.2 });
    s += drawWire('V32', [[808, 362], [808, 424]], result, { hideLabel: true, width: 2.2 });
    s += drawWire('W32', [[820, 362], [820, 424]], result, { hideLabel: true, width: 2.2 });
    s += drawWire('N32', [[832, 362], [832, 424]], result, { lx: 840, ly: 400, anchor: 'start', width: 2.6 });
    var bh2Cls = (an.vU > 280 || an.vV > 280 || an.vW > 280) ? 'fault' : ((result.wireStatus.N32 && result.wireStatus.N32.fault === 'open') ? 'warn' : ((an.sourceOk && an.q22On) ? 'on' : ''));
    s += drawBox(762, 424, 114, 60, '集便伴热2', 'U32~W32 / N32', bh2Cls);

    // 左侧底部: Q6(16A)在线三相断路器 -> 电开水炉 (上游 U2/V2/W2 保持带电色，下游 U34/V34/W34 受 Q6 控制!)
    var q6UpUCol = wireVisual('U2', result).color;
    var q6UpVCol = wireVisual('V2', result).color;
    var q6UpWCol = wireVisual('W2', result).color;
    s += '<path d="M176,138 L176,266" fill="none" stroke="' + q6UpUCol + '" stroke-width="2.2"/>';
    s += '<path d="M186,174 L186,266" fill="none" stroke="' + q6UpVCol + '" stroke-width="2.2"/>';
    s += '<path d="M196,210 L196,266" fill="none" stroke="' + q6UpWCol + '" stroke-width="2.2"/>';
    s += drawBreaker('Q6', 186, 280, state, result, { labelPos: 'right' });
    s += drawWire('U34', [[176, 294], [176, 318], [142, 318]], result, { lx: 214, ly: 321, anchor: 'start', width: 2.2 });
    s += drawWire('V34', [[186, 294], [186, 333], [142, 333]], result, { lx: 214, ly: 336, anchor: 'start', width: 2.2 });
    s += drawWire('W34', [[196, 294], [196, 348], [142, 348]], result, { lx: 214, ly: 351, anchor: 'start', width: 2.2 });
    s += drawBox(24, 304, 118, 62, '电开水炉', an.boilerOk ? '运行 (380V)' : '失电/分闸', an.boilerOk ? 'on' : 'warn');

    s += drawBox(24, 412, 134, 72, '单相逆变器', 'DC110→AC220V 1~', result.dc110.czPowerOk ? 'on' : 'warn');
    s += drawWire('U210', [[158, 430], [238, 430]], result, { lx: 198, ly: 422 });
    s += drawWire('N210', [[158, 466], [238, 466]], result, { lx: 198, ly: 482 });
    s += drawBreaker('Q8', 264, 448, state, result);
    s += drawWire('U212', [[290, 430], [358, 430]], result, { lx: 324, ly: 414 });
    s += drawWire('N212', [[290, 466], [358, 466]], result, { lx: 324, ly: 488 });
    s += drawBox(358, 418, 102, 62, '交流插座 CZ', result.dc110.czPowerOk ? '220V 正常' : '异常/失电', result.dc110.czPowerOk ? 'on' : 'fault');

    // 万用表测试点 (全部与线号错开)
    s += drawProbePoint('U3', 360, 136, 'U3', state._probes, 'top');
    s += drawProbePoint('V3', 360, 174, 'V3', state._probes, 'top');
    s += drawProbePoint('W3', 360, 212, 'W3', state._probes, 'top');
    s += drawProbePoint('N3', 598, 252, 'N3排', state._probes, 'bottom');
    s += drawProbePoint('N7', 546, 306, 'N7测点', state._probes, 'right');
    s += drawProbePoint('U34', 154, 318, '', state._probes, 'top');
    s += drawProbePoint('U212', 324, 430, '', state._probes, 'top');
    s += drawProbePoint('N212', 324, 466, '', state._probes, 'bottom');
    s += drawProbePoint('PE', 44, 526, 'PE地', state._probes, 'right');

    return { vb: '0 0 900 560', svg: s };
  }

  // ==================== 视图 4: DC110V 控制与 SA1/SA2 (3A-5C) ====================
  function renderDc110Ctrl(state, result) {
    var s = '';
    s += drawZoneTitle('DC110V 控制母线、SA1/SA2 开关与 HL1~HL6 指示灯', '原图区域 3A–5C / Q18·198A·KM3·SA1·KA10·KA20·Q4·SA2·KA3·KA4');

    // 母线 +111 / -111
    s += drawWire('+111', [[34, 82], [858, 82]], result, { lx: 108, ly: 73, width: 3.5, showVolt: true });
    s += drawWire('-111', [[34, 482], [858, 482]], result, { lx: 108, ly: 500, width: 3.8, mx: 256, my: 482 });

    // 支路 1: 供电请求/允许 (原图 4A: 198 -> VD0 -> 198A -> KM3)
    s += '<line x1="94" y1="82" x2="94" y2="124" stroke="' + wireVisual('+111', result).color + '" stroke-width="2.5"/>';
    s += drawBreaker('Q18', 94, 138, state, result, { labelPos: 'left' });
    s += drawWire('+141', [[94, 152], [94, 214]], result, { lx: 84, ly: 190, anchor: 'end' });
    s += drawBox(42, 214, 104, 50, 'VD1 / SB2', '去干线41请求', '');
    s += '<g class="wire-group" data-wire-id="VD0_DIODE"><title>VD0 隔离二极管 (198→198A) — 点击设开路</title>';
    s += drawBox(158, 136, 64, 34, 'VD0', '198→198A', result.wireStatus.VD0_DIODE && result.wireStatus.VD0_DIODE.fault === 'open' ? 'fault' : '', 4);
    s += '</g>';
    s += drawWire('198A', [[190, 170], [190, 314]], result, { lx: 198, ly: 242, anchor: 'start' });
    s += drawBox(142, 314, 96, 56, 'KM3 线圈', result.dc600.km3Energized ? '供电允许 ON' : '失电释放', result.dc600.km3Energized ? 'on' : 'fault');
    s += '<line x1="190" y1="370" x2="190" y2="482" stroke="' + wireVisual('-111', result).color + '" stroke-width="2.5"/>';

    // 支路 2: 原图两级驱动 +111 -> +111A -> SA1 -> 540/541 -> KM2NC/KM1NC -> +191/+192 -> KA10/KA20 -> +151/+152 -> KM1/KM2
    s += drawWire('+111A', [[337, 82], [337, 128]], result, { lx: 345, ly: 108, anchor: 'start' });
    s += drawBox(278, 128, 118, 66, 'SA1 供电选择', state.controls.sa1.toUpperCase(), 'on');
    s += drawWire('540', [[306, 194], [306, 254]], result, { lx: 296, ly: 224, anchor: 'end' });
    s += drawWire('+191', [[306, 254], [306, 314]], result, { lx: 296, ly: 282, anchor: 'end' });
    s += drawBox(258, 314, 96, 52, 'KA10 / KM2NC', result.dc600.ka10On ? '吸合(+151)' : '释放', result.dc600.ka10On ? 'on' : '');
    s += drawWire('+151', [[306, 366], [306, 404]], result, { lx: 296, ly: 388, anchor: 'end' });
    s += drawBox(258, 404, 96, 42, 'KM1 线圈', result.dc600.km1On ? 'I路吸合' : '释放', result.dc600.km1On ? 'on' : '');
    s += '<line x1="306" y1="446" x2="306" y2="482" stroke="' + wireVisual('-111', result).color + '" stroke-width="2.5"/>';

    s += drawWire('541', [[368, 194], [368, 254]], result, { lx: 378, ly: 224, anchor: 'start' });
    s += drawWire('+192', [[368, 254], [414, 254], [414, 314]], result, { lx: 422, ly: 282, anchor: 'start' });
    s += drawBox(368, 314, 94, 52, 'KA20 / KM1NC', result.dc600.ka20On ? '吸合(+152)' : '释放', result.dc600.ka20On ? 'on' : '');
    s += drawWire('+152', [[415, 366], [415, 404]], result, { lx: 424, ly: 388, anchor: 'start' });
    s += drawBox(368, 404, 94, 42, 'KM2 线圈', result.dc600.km2On ? 'II路吸合' : '释放', result.dc600.km2On ? 'on' : '');
    s += '<line x1="415" y1="446" x2="415" y2="482" stroke="' + wireVisual('-111', result).color + '" stroke-width="2.5"/>';

    // 支路 3: Q4 双极空开 (原图 5A: 正极 +111→+112 与 负极 -111→-112 均经过 Q4!)
    s += '<line x1="550" y1="82" x2="550" y2="124" stroke="' + wireVisual('+111', result).color + '" stroke-width="2.5"/>';
    s += '<path d="M474,482 L474,104 L526,104 L526,124" fill="none" stroke="' + wireVisual('-111', result).color + '" stroke-width="2.5"/>';
    s += drawBreaker('Q4', 538, 138, state, result);
    s += drawWire('+112', [[550, 152], [550, 206], [708, 206]], result, { lx: 626, ly: 196, width: 3.2, showVolt: true });
    s += drawWire('-112', [[526, 152], [526, 174], [488, 174], [488, 412], [708, 412]], result, { lx: 626, ly: 430, width: 3.4 });
    s += drawBox(504, 244, 102, 64, 'SA2 空调工况', state.controls.sa2, 'on');
    s += drawBox(628, 244, 96, 64, 'KA3 试验暖', state.controls.sa2 === 'test_heat' && result.dc110.hvacCtrlAlive ? '吸合' : '释放', state.controls.sa2 === 'test_heat' && result.dc110.hvacCtrlAlive ? 'warn' : '');
    s += drawBox(628, 326, 96, 60, 'KA4 试验冷', state.controls.sa2 === 'test_cool' && result.dc110.hvacCtrlAlive ? '吸合' : '释放', state.controls.sa2 === 'test_cool' && result.dc110.hvacCtrlAlive ? 'on' : '');

    // 右侧 HL1~HL6 状态柱
    var hlNames = ['I路', 'II路', '空调', '变换箱', '绝缘', '单逆'];
    for (var i = 0; i < 6; i++) {
      var id = 'HL' + (i + 1);
      var st = result.hl[id];
      var y = 114 + i * 56;
      s += drawBox(752, y, 114, 42, id + ' ' + hlNames[i], st === 'green' ? '绿灯亮' : (st === 'red' ? '红灯亮!' : (st === 'orange' ? '橙灯故障!' : '熄灭')), st === 'green' ? 'on' : (st === 'red' ? 'fault' : (st === 'orange' ? 'warn' : '')));
    }

    // 清晰错位测点
    s += drawProbePoint('+111', 56, 82, '', state._probes, 'top');
    s += drawProbePoint('-111', 56, 482, '', state._probes, 'bottom');
    s += drawProbePoint('+191', 306, 278, '', state._probes, 'left');
    s += drawProbePoint('KM1_A1', 258, 424, 'A1', state._probes, 'left');
    s += drawProbePoint('KM1_A2', 306, 464, 'A2', state._probes, 'left');
    s += drawProbePoint('Q4_3', 500, 104, 'Q4_3', state._probes, 'top');
    s += drawProbePoint('Q4_4', 488, 188, 'Q4_4', state._probes, 'right');
    s += drawProbePoint('+112', 576, 206, '', state._probes, 'top');
    s += drawProbePoint('-112', 576, 412, '', state._probes, 'bottom');
    s += drawProbePoint('198A', 190, 196, '', state._probes, 'right');
    s += drawProbePoint('PE', 44, 526, 'PE地', state._probes, 'right');

    return { vb: '0 0 900 560', svg: s };
  }

  // ==================== 视图: AC380V 三相动力主回路 (空调1/2 + 预热器 + 电开水炉) ====================
  function renderAc380(state, result) {
    var cs = result.hvac.compStatus;
    var s = '';
    s += drawZoneTitle('AC380V 三相动力主回路（空调机组1/2 · 预热器 · 电开水炉）');

    // 机组1 (独立竖向分配母线 x=166 -> 在线 KM/FR 接触器热继 -> 电机)
    s += '<rect x="24" y="64" width="414" height="252" rx="8" fill="rgba(56,189,248,0.04)" stroke="#334155"/>';
    s += '<text x="38" y="84" fill="#bae6fd" font-size="11.5" font-weight="700">空调机组1 (NBQ1 U1/V1/W1 → Q11 → KM/FR → 电机)</text>';
    s += drawWire('U1', [[38, 122], [88, 122]], result, { lx: 63, ly: 114 });
    s += drawBreaker('Q11', 114, 122, state, result);
    var q11BusCol = result.hvac.q11On ? '#facc15' : '#475569';
    s += '<line x1="140" y1="122" x2="166" y2="122" stroke="' + q11BusCol + '" stroke-width="2.6"/>';
    s += '<line x1="166" y1="122" x2="166" y2="284" stroke="' + q11BusCol + '" stroke-width="2.6"/>';

    var drawHvacTag = function (x, y, txt, wireId, ok) {
      s += '<g class="wire-group" data-wire-id="' + wireId + '"><rect x="' + (x - 28) + '" y="' + (y - 9) + '" width="56" height="18" rx="3" fill="' + (ok ? '#0e221b' : '#18181b') + '" stroke="' + (ok ? '#22c55e' : '#64748b') + '" stroke-width="1.1"/><text x="' + x + '" y="' + (y + 3) + '" text-anchor="middle" fill="#e2e8f0" font-size="8" font-family="monospace">' + txt + '</text></g>';
    };

    s += drawWire('U11', [[166, 122], [188, 122]], result, { hideLabel: true });
    s += drawWire('U11', [[244, 122], [268, 122]], result, { hideLabel: true });
    drawHvacTag(216, 122, 'KM11/FR11', 'FR11_NC', cs.m11);
    s += drawBox(268, 98, 156, 44, 'M11/M12 通风机1', cs.m11 ? '运行中' : '停机', cs.m11 ? 'on' : '');

    s += drawWire('U14', [[166, 178], [188, 178]], result, { hideLabel: true });
    s += drawWire('U14', [[244, 178], [268, 178]], result, { hideLabel: true });
    drawHvacTag(216, 178, 'KM14/FR14', 'FR14_NC', cs.m14);
    s += drawBox(268, 156, 156, 44, 'M14 冷凝风机14', cs.m14 ? '运行中' : '停机', cs.m14 ? 'on' : '');

    s += drawWire('U16', [[166, 224], [188, 224]], result, { hideLabel: true });
    s += drawWire('U16', [[244, 224], [268, 224]], result, { hideLabel: true });
    s += drawWire('V16', [[166, 234], [188, 234]], result, { hideLabel: true });
    s += drawWire('V16', [[244, 234], [268, 234]], result, { hideLabel: true });
    s += drawWire('W16', [[166, 244], [188, 244]], result, { hideLabel: true });
    s += drawWire('W16', [[244, 244], [268, 244]], result, { hideLabel: true });
    drawHvacTag(216, 234, 'KM16/FA16', 'KM16_MAIN_U', cs.m16);
    s += drawBox(268, 212, 156, 44, 'M16 压缩机1-1', result.hvac.comp11Fault ? '缺相过载 ' + result.hvac.comp11Current.toFixed(1) + 'A!' : (cs.m16 ? ('运行 ' + result.refrigeration.ratedCompA.toFixed(1) + 'A') : '停机'), result.hvac.comp11Fault ? 'fault' : (cs.m16 ? 'on' : ''));

    s += drawWire('U17', [[166, 284], [188, 284]], result, { hideLabel: true });
    s += drawWire('U17', [[244, 284], [268, 284]], result, { hideLabel: true });
    drawHvacTag(216, 284, 'KM17/FA17', 'U17', cs.m17);
    s += drawBox(268, 264, 156, 40, 'M17 压缩机1-2', cs.m17 ? '运行' : '停机', cs.m17 ? 'on' : '');

    // 机组2
    s += '<rect x="458" y="64" width="414" height="252" rx="8" fill="rgba(56,189,248,0.04)" stroke="#334155"/>';
    s += '<text x="472" y="84" fill="#bae6fd" font-size="11.5" font-weight="700">空调机组2 (NBQ2 U2/V2/W2 → Q21 → KM/FR → 电机)</text>';
    s += drawWire('U2', [[472, 122], [522, 122]], result, { lx: 497, ly: 114 });
    s += drawBreaker('Q21', 548, 122, state, result);
    var q21BusCol = result.hvac.q21On ? '#facc15' : '#475569';
    s += '<line x1="574" y1="122" x2="600" y2="122" stroke="' + q21BusCol + '" stroke-width="2.6"/>';
    s += '<line x1="600" y1="122" x2="600" y2="284" stroke="' + q21BusCol + '" stroke-width="2.6"/>';

    s += '<line x1="600" y1="122" x2="622" y2="122" stroke="' + q21BusCol + '" stroke-width="2.2"/>';
    s += '<line x1="678" y1="122" x2="702" y2="122" stroke="' + q21BusCol + '" stroke-width="2.2"/>';
    drawHvacTag(650, 122, 'KM21/FR21', 'FR21_NC', cs.m21);
    s += drawBox(702, 98, 156, 44, 'M21/M22 通风机2', cs.m21 ? '运行中' : '停机', cs.m21 ? 'on' : '');
    s += '<line x1="600" y1="178" x2="622" y2="178" stroke="' + q21BusCol + '" stroke-width="2.2"/>';
    s += '<line x1="678" y1="178" x2="702" y2="178" stroke="' + q21BusCol + '" stroke-width="2.2"/>';
    drawHvacTag(650, 178, 'KM24/FR24', 'FR24_NC', cs.m24);
    s += drawBox(702, 156, 156, 44, 'M24 冷凝风机24', cs.m24 ? '运行中' : '停机', cs.m24 ? 'on' : '');
    s += drawWire('U26', [[600, 234], [622, 234]], result, { hideLabel: true });
    s += drawWire('U26', [[678, 234], [702, 234]], result, { hideLabel: true });
    drawHvacTag(650, 234, 'KM26/FA26', 'KM26_MAIN_U', cs.m26);
    s += drawBox(702, 212, 156, 44, 'M26 压缩机2-1', result.hvac.comp21Fault ? '缺相过载 ' + result.hvac.comp21Current.toFixed(1) + 'A!' : (cs.m26 ? ('运行 ' + result.refrigeration.ratedCompA.toFixed(1) + 'A') : '停机'), result.hvac.comp21Fault ? 'fault' : (cs.m26 ? 'on' : ''));
    s += drawWire('U27', [[600, 284], [622, 284]], result, { hideLabel: true });
    s += drawWire('U27', [[678, 284], [702, 284]], result, { hideLabel: true });
    drawHvacTag(650, 284, 'KM27/FA27', 'U27', cs.m27);
    s += drawBox(702, 264, 156, 40, 'M27 压缩机2-2', cs.m27 ? '运行' : '停机', cs.m27 ? 'on' : '');

    // 下排: 预热器1 (Q13/Q14), 预热器2 (Q23/Q24), 电开水炉 (Q6)
    s += '<rect x="24" y="344" width="270" height="156" rx="8" fill="rgba(245,158,11,0.04)" stroke="#334155"/>';
    s += '<text x="38" y="366" fill="#fde68a" font-size="11" font-weight="700">机组1 空气预热器 (380V)</text>';
    s += drawBreaker('Q13', 72, 402, state, result, { labelPos: 'tb' });
    s += drawWire('U18', [[97, 402], [154, 402]], result, { lx: 125, ly: 394 });
    s += drawBox(154, 382, 126, 40, 'DR11 预热1-1', cs.dr11 ? '加热中' : '未投入', cs.dr11 ? 'warn' : '');
    s += drawBreaker('Q14', 72, 462, state, result, { labelPos: 'tb' });
    s += drawWire('U19', [[97, 462], [154, 462]], result, { lx: 125, ly: 454 });
    s += drawBox(154, 442, 126, 40, 'DR12 预热1-2', cs.dr12 ? '加热中' : '未投入', cs.dr12 ? 'warn' : '');

    s += '<rect x="310" y="344" width="270" height="156" rx="8" fill="rgba(245,158,11,0.04)" stroke="#334155"/>';
    s += '<text x="324" y="366" fill="#fde68a" font-size="11" font-weight="700">机组2 空气预热器 (380V)</text>';
    s += drawBreaker('Q23', 358, 402, state, result, { labelPos: 'tb' });
    s += drawWire('U28', [[383, 402], [440, 402]], result, { lx: 411, ly: 394 });
    s += drawBox(440, 382, 126, 40, 'DR21 预热2-1', cs.dr21 ? '加热中' : '未投入', cs.dr21 ? 'warn' : '');
    s += drawBreaker('Q24', 358, 462, state, result, { labelPos: 'tb' });
    s += drawWire('U29', [[383, 462], [440, 462]], result, { lx: 411, ly: 454 });
    s += drawBox(440, 442, 126, 40, 'DR22 预热2-2', cs.dr22 ? '加热中' : '未投入', cs.dr22 ? 'warn' : '');

    s += '<rect x="596" y="344" width="276" height="156" rx="8" fill="rgba(56,189,248,0.04)" stroke="#334155"/>';
    s += '<text x="610" y="366" fill="#bae6fd" font-size="11" font-weight="700">电开水炉 (NBQ2 → Q6 → 380V)</text>';
    s += drawBreaker('Q6', 648, 424, state, result, { labelPos: 'tb' });
    s += drawWire('U34', [[673, 405], [734, 405]], result, { lx: 703, ly: 397, width: 2.2 });
    s += drawWire('V34', [[673, 424], [734, 424]], result, { lx: 703, ly: 436, width: 2.2 });
    s += drawWire('W34', [[673, 444], [734, 444]], result, { lx: 703, ly: 459, width: 2.2 });
    s += drawBox(734, 392, 124, 64, '电开水炉', result.acNeutral.boilerOk ? '运行 (380V)' : '失电/分闸', result.acNeutral.boilerOk ? 'on' : 'warn');

    s += drawProbePoint('U16', 256, 224, '', state._probes, 'top');
    s += drawProbePoint('U34', 690, 405, '', state._probes, 'top');
    s += drawProbePoint('PE', 44, 528, 'PE地', state._probes, 'right');

    return { vb: '0 0 900 560', svg: s };
  }

  // ==================== 视图: DC48V 尾灯与列尾独立电源 ====================
  function renderDc48(state, result) {
    var d48 = result.dc48 || {};
    var s = '';
    s += drawZoneTitle('DC48V 尾灯与列尾独立电源回路');

    // 第1路: DY2 尾灯工作电源
    s += '<rect x="24" y="84" width="852" height="170" rx="10" fill="rgba(56,189,248,0.04)" stroke="#334155"/>';
    s += '<text x="42" y="108" fill="#bae6fd" font-size="11.5" font-weight="700">尾灯工作电源支路（DC110V → FU15 → DY2 → FU11 → DC48V）</text>';
    s += drawBox(42, 134, 120, 82, 'DC110V 电源', '+113 / -111', result.dcAux.load121Ok || result.dc110.ctrl111Alive ? 'on' : 'warn');
    s += drawBreaker('FU15', 224, 154, state, result, { labelPos: 'tb' });
    s += '<line x1="162" y1="154" x2="199" y2="154" stroke="' + wireVisual('+113', result).color + '" stroke-width="2.6"/>';
    s += drawWire('+148', [[249, 154], [336, 154]], result, { lx: 292, ly: 144, showVolt: true });
    s += '<line x1="162" y1="196" x2="336" y2="196" stroke="' + wireVisual('-111', result).color + '" stroke-width="2.6"/>';
    s += '<text class="wire-label" x="249" y="213" text-anchor="middle" fill="' + wireVisual('-111', result).color + '">-111</text>';
    s += drawBox(336, 134, 146, 82, 'DY2 尾灯电源', d48.dy2InOk ? 'DC110→48V 正常' : '输入失电!', d48.dy2InOk ? 'on' : 'fault');
    s += '<line x1="482" y1="154" x2="521" y2="154" stroke="' + (d48.dy2InOk ? '#ef4444' : '#475569') + '" stroke-width="2.6"/>';
    s += drawBreaker('FU11', 546, 154, state, result, { labelPos: 'tb' });
    s += drawWire('+48V1', [[571, 154], [696, 154]], result, { lx: 634, ly: 144, showVolt: true });
    s += drawWire('-48V', [[482, 196], [696, 196]], result, { lx: 589, ly: 214, width: 3.0 });
    s += drawBox(696, 134, 158, 82, '列车尾灯插座', d48.dy2OutOk ? 'DC48V 正常' : '失电/断开!', d48.dy2OutOk ? 'on' : 'warn');

    // 第2路: DY3 列尾电源模块
    s += '<rect x="24" y="284" width="852" height="170" rx="10" fill="rgba(56,189,248,0.04)" stroke="#334155"/>';
    s += '<text x="42" y="308" fill="#bae6fd" font-size="11.5" font-weight="700">列尾电源模块支路（DC110V → FU24 → DY3 → FU25 → DC48V）</text>';
    s += drawBox(42, 334, 120, 82, 'DC110V 电源', '+113 / -111', result.dcAux.load121Ok || result.dc110.ctrl111Alive ? 'on' : 'warn');
    s += drawBreaker('FU24', 224, 354, state, result, { labelPos: 'tb' });
    s += '<line x1="162" y1="354" x2="199" y2="354" stroke="' + wireVisual('+113', result).color + '" stroke-width="2.6"/>';
    s += drawWire('+158', [[249, 354], [336, 354]], result, { lx: 292, ly: 344, showVolt: true });
    s += '<line x1="162" y1="396" x2="336" y2="396" stroke="' + wireVisual('-111', result).color + '" stroke-width="2.6"/>';
    s += '<text class="wire-label" x="249" y="413" text-anchor="middle" fill="' + wireVisual('-111', result).color + '">-111</text>';
    s += drawBox(336, 334, 146, 82, 'DY3 列尾电源', d48.dy3InOk ? 'DC110→48V 正常' : '输入失电!', d48.dy3InOk ? 'on' : 'fault');
    s += '<line x1="482" y1="354" x2="521" y2="354" stroke="' + (d48.dy3InOk ? '#ef4444' : '#475569') + '" stroke-width="2.6"/>';
    s += drawBreaker('FU25', 546, 354, state, result, { labelPos: 'tb' });
    s += drawWire('+48V3', [[571, 354], [696, 354]], result, { lx: 634, ly: 344, showVolt: true });
    s += drawWire('-48V1', [[482, 396], [696, 396]], result, { lx: 589, ly: 414, width: 3.0 });
    s += drawBox(696, 334, 158, 82, '列尾安全防护装置', d48.dy3OutOk ? 'DC48V 正常' : '失电/断开!', d48.dy3OutOk ? 'on' : 'warn');

    s += drawProbePoint('+113', 180, 154, '', state._probes, 'top');
    s += drawProbePoint('+48V1', 674, 154, '', state._probes, 'top');
    s += drawProbePoint('-48V', 674, 196, '', state._probes, 'bottom');
    s += drawProbePoint('+48V3', 674, 354, '', state._probes, 'top');
    s += drawProbePoint('-48V1', 674, 396, '', state._probes, 'bottom');
    s += drawProbePoint('PE', 44, 514, 'PE地', state._probes, 'right');

    return { vb: '0 0 900 560', svg: s };
  }

  // ==================== 视图: DC24V PLC 控制电源、触摸屏与网络 ====================
  function renderDc24(state, result) {
    var s = '';
    s += drawZoneTitle('DC24V PLC 控制电源、触摸屏与网络通信回路');

    s += drawBox(28, 206, 118, 90, 'DC110V 控制', '+111 / -111', result.dc110.ctrl111Alive ? 'on' : 'fault');
    s += '<line x1="146" y1="228" x2="180" y2="228" stroke="' + wireVisual('+111', result).color + '" stroke-width="2.6"/>';
    s += drawBreaker('FU16', 205, 228, state, result, { labelPos: 'tb' });
    s += drawWire('+114', [[230, 228], [284, 228]], result, { lx: 257, ly: 218 });
    s += '<line x1="146" y1="274" x2="284" y2="274" stroke="' + wireVisual('-111', result).color + '" stroke-width="2.6"/>';
    s += '<text class="wire-label" x="215" y="291" text-anchor="middle" fill="' + wireVisual('-111', result).color + '">-111</text>';
    s += drawBox(284, 206, 134, 90, 'DY1 电源模块', result.plc.alive ? 'DC110→24V 正常' : '失电停机!', result.plc.alive ? 'on' : 'fault');

    var p24Col = wireVisual('+24V', result).color;
    var n24Col = wireVisual('-24V', result).color;
    s += drawWire('+24V', [[418, 228], [496, 228]], result, { lx: 457, ly: 218, showVolt: false });
    s += drawWire('-24V', [[418, 274], [520, 274]], result, { lx: 457, ly: 292, width: 3.0 });
    s += '<line x1="496" y1="110" x2="496" y2="412" stroke="' + p24Col + '" stroke-width="3"/>';
    s += '<line x1="520" y1="138" x2="520" y2="440" stroke="' + n24Col + '" stroke-width="3"/>';
    s += '<text class="wire-label" x="496" y="96" text-anchor="middle" fill="' + p24Col + '">+24V</text>';
    s += '<text class="wire-label" x="520" y="458" text-anchor="middle" fill="' + n24Col + '">-24V</text>';

    var loads24 = [
      { y: 84, w: 162, title: 'PLC1 空调主控器', sub: result.plc.alive ? result.plc.hvacLabel : '离线无电!', cls: result.plc.alive ? (result.plc.pt100Ok ? 'on' : 'warn') : 'fault' },
      { y: 184, w: 288, title: 'PLC2 综合监控主控器', sub: result.plc.alive ? '运行中 (RS-232 通信)' : '离线无电!', cls: result.plc.alive ? 'on' : 'fault' },
      { y: 284, w: 288, title: 'SPT / XTOPMQ 触摸屏', sub: result.plc.alive ? '显示正常' : '黑屏无显示!', cls: result.plc.alive ? 'on' : 'fault' },
      { y: 384, w: 288, title: 'WG1 / WG9 网关 & DL 代理', sub: result.plc.alive ? '网络在线 (LWA/LWB)' : '失电离线', cls: result.plc.alive ? 'on' : 'warn' }
    ];
    loads24.forEach(function (item) {
      s += '<line x1="496" y1="' + (item.y + 24) + '" x2="584" y2="' + (item.y + 24) + '" stroke="' + p24Col + '" stroke-width="2.2"/>';
      s += '<line x1="520" y1="' + (item.y + 48) + '" x2="584" y2="' + (item.y + 48) + '" stroke="' + n24Col + '" stroke-width="2.2"/>';
      s += drawBox(584, item.y, item.w, 72, item.title, item.sub, item.cls);
    });

    // PT100 温度传感器
    s += drawWire('PT100_WA', [[746, 120], [786, 120]], result, { lx: 766, ly: 108 });
    s += drawBox(786, 84, 88, 72, 'ST(PT100)', state.controls.indoorTemp + '℃', result.plc.pt100Ok ? 'on' : 'fault');

    s += drawProbePoint('+24V', 444, 228, '', state._probes, 'top');
    s += drawProbePoint('-24V', 444, 274, '', state._probes, 'bottom');
    s += drawProbePoint('PT100_WA', 766, 120, '', state._probes, 'bottom');
    s += drawProbePoint('PE', 44, 514, 'PE地', state._probes, 'right');

    return { vb: '0 0 900 560', svg: s };
  }

  // ==================== 视图: DC12V (±12V) 霍尔传感器与模拟量采样 ====================
  function renderDc12(state, result) {
    var d12 = result.dc12 || {};
    var s = '';
    s += drawZoneTitle('DC12V (±12V) 霍尔传感器供电与模拟量采样回路');

    s += drawBox(28, 206, 118, 90, 'DC110V 控制', '+111 / -111', result.dc110.ctrl111Alive ? 'on' : 'fault');
    s += '<line x1="146" y1="228" x2="180" y2="228" stroke="' + wireVisual('+111', result).color + '" stroke-width="2.6"/>';
    s += drawBreaker('FU16', 205, 228, state, result, { labelPos: 'tb' });
    s += drawWire('+114', [[230, 228], [284, 228]], result, { lx: 257, ly: 218 });
    s += '<line x1="146" y1="274" x2="284" y2="274" stroke="' + wireVisual('-111', result).color + '" stroke-width="2.6"/>';
    s += '<text class="wire-label" x="215" y="291" text-anchor="middle" fill="' + wireVisual('-111', result).color + '">-111</text>';
    s += drawBox(284, 198, 134, 108, 'DY1 (±12V模块)', d12.alive ? '±12V / AGND 正常' : '输出异常!', d12.alive ? 'on' : 'fault');

    var p12Col = wireVisual('+12V', result).color;
    var agCol = wireVisual('AGND', result).color;
    var n12Col = wireVisual('-12V', result).color;

    s += drawWire('+12V', [[418, 218], [500, 218]], result, { lx: 459, ly: 208 });
    s += drawWire('AGND', [[418, 252], [514, 252]], result, { lx: 459, ly: 242 });
    s += drawWire('-12V', [[418, 286], [528, 286]], result, { lx: 459, ly: 302 });

    s += '<line x1="500" y1="120" x2="500" y2="380" stroke="' + p12Col + '" stroke-width="2.4"/>';
    s += '<line x1="514" y1="138" x2="514" y2="398" stroke="' + agCol + '" stroke-width="2.4"/>';
    s += '<line x1="528" y1="156" x2="528" y2="416" stroke="' + n12Col + '" stroke-width="2.4"/>';

    var groups = [
      { y: 100, title: 'DC600V 霍尔传感组', sub: 'JK1 / JK2 / JK3 / JK11 / JK12' },
      { y: 214, title: 'DC110V 霍尔传感组', sub: 'JK4 / JK5 / JK13 / JK14 + TLMK' },
      { y: 328, title: 'AC380V 霍尔传感组', sub: 'JK6 ~ JK10 (逆变/压机电流)' }
    ];
    groups.forEach(function (g) {
      s += '<line x1="500" y1="' + (g.y + 20) + '" x2="554" y2="' + (g.y + 20) + '" stroke="' + p12Col + '" stroke-width="2"/>';
      s += '<line x1="514" y1="' + (g.y + 38) + '" x2="554" y2="' + (g.y + 38) + '" stroke="' + agCol + '" stroke-width="2"/>';
      s += '<line x1="528" y1="' + (g.y + 56) + '" x2="554" y2="' + (g.y + 56) + '" stroke="' + n12Col + '" stroke-width="2"/>';
      s += drawBox(554, g.y, 176, 76, g.title, g.sub, d12.alive ? 'on' : 'warn');
      s += '<line x1="730" y1="' + (g.y + 38) + '" x2="762" y2="' + (g.y + 38) + '" stroke="' + (d12.alive ? '#2dd4bf' : '#475569') + '" stroke-width="2.2"/>';
    });

    s += drawBox(762, 166, 114, 172, 'PLC 模拟量板', d12.alive ? '采样正常' : '漂移/归零!', d12.alive ? 'on' : 'fault');

    s += drawProbePoint('+12V', 436, 218, '', state._probes, 'top');
    s += drawProbePoint('AGND', 436, 252, '', state._probes, 'bottom');
    s += drawProbePoint('-12V', 436, 286, '', state._probes, 'bottom');
    s += drawProbePoint('PE', 44, 514, 'PE地', state._probes, 'right');

    return { vb: '0 0 900 560', svg: s };
  }

  // ==================== 视图 6: 空调双制冷循环原理图 (彻底重构防碰撞!) ====================
  function drawFanIcon(cx, cy, r, spinClass, title, sub, active, reversed) {
    var col = reversed ? '#f97316' : (active ? '#38bdf8' : '#64748b');
    var bladeFill = reversed ? 'rgba(249,115,22,0.28)' : (active ? 'rgba(56,189,248,0.28)' : 'rgba(100,116,139,0.18)');
    var blades = '';
    for (var i = 0; i < 3; i++) {
      blades += '<ellipse cx="0" cy="' + (-r * 0.44).toFixed(1) + '" rx="' + (r * 0.22).toFixed(1) + '" ry="' + (r * 0.44).toFixed(1) + '" fill="' + bladeFill + '" stroke="' + col + '" stroke-width="1.3" transform="rotate(' + (i * 120) + ')"/>';
    }
    return '<g transform="translate(' + cx + ',' + cy + ')">'
      + '<circle r="' + r + '" fill="#0b1322" stroke="' + col + '" stroke-width="1.8"/>'
      + '<g class="' + spinClass + '">' + blades + '<circle r="4" fill="' + col + '"/></g>'
      + '<text class="probe-label" y="' + (r + 16) + '" text-anchor="middle" style="font-size:10.5px;">' + esc(title) + '</text>'
      + (sub ? '<text class="probe-label" y="' + (r + 29) + '" text-anchor="middle" style="font-size:9px;fill:' + (reversed ? '#fdba74' : (active ? '#7dd3fc' : '#94a3b8')) + ';">' + esc(sub) + '</text>' : '')
      + '</g>';
  }

  function drawScrollComp(cx, cy, r, label, sub, running, fault, wireId) {
    var stroke = fault ? '#ef4444' : (running ? '#22c55e' : '#64748b');
    var fill = fault ? '#2b0f14' : (running ? '#0e241b' : '#111a2b');
    // 文字放在压缩机圆的左侧，彻底避开吸气管与压力开关!
    return '<g class="wire-group" data-wire-id="' + esc(wireId) + '" transform="translate(' + cx + ',' + cy + ')">'
      + '<title>' + esc(label + ' — 点击设定故障') + '</title>'
      + '<circle r="' + r + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="2"/>'
      + '<path d="M-9,-4 C-9,-14 10,-14 10,0 C10,12 -12,12 -12,-1 C-12,-8 0,-8 2,-1 C3,3 -2,5 -4,2" fill="none" stroke="' + stroke + '" stroke-width="1.8"/>'
      + '<text class="probe-label" x="' + (-r - 10) + '" y="-2" text-anchor="end" style="font-size:10.5px;">' + esc(label) + '</text>'
      + '<text class="probe-label" x="' + (-r - 10) + '" y="12" text-anchor="end" style="font-size:9.5px;fill:' + (fault ? '#fca5a5' : (running ? '#86efac' : '#94a3b8')) + ';">' + esc(sub) + '</text>'
      + '</g>';
  }

  function drawPressureSwitch(x, y, tag, mpa, closed, wireId, label) {
    var warn = !closed;
    var stroke = warn ? '#ef4444' : '#22c55e';
    var bg = warn ? '#320d14' : '#0f1f1a';
    return '<g class="wire-group" data-wire-id="' + esc(wireId) + '" transform="translate(' + x + ',' + y + ')">'
      + '<title>' + esc(label + ' — ' + mpa.toFixed(2) + ' MPa — 点击设定故障') + '</title>'
      + '<rect x="-26" y="-14" width="52" height="28" rx="4" fill="' + bg + '" stroke="' + stroke + '" stroke-width="1.5"/>'
      + '<text y="-2" text-anchor="middle" fill="' + (warn ? '#fca5a5' : '#bbf7d0') + '" font-size="9.5" font-weight="700" font-family="monospace">' + esc(tag) + '</text>'
      + '<text y="10" text-anchor="middle" fill="#e2e8f0" font-size="8.5" font-family="monospace">' + mpa.toFixed(2) + 'M</text>'
      + '</g>';
  }

  function renderHvacCycleUnit(state, result, unitNo) {
    var isU2 = unitNo === 2;
    var ref = isU2 ? result.refrigeration2 : result.refrigeration;
    var s1 = ref.sys1;
    var s2 = ref.sys2;
    var cfg = isU2 ? {
      title: '2号空调机组制冷循环与机电联锁图 (KLD-29)',
      cond1Title: '冷凝器 3 (系统3)',
      cond2Title: '冷凝器 4 (系统4)',
      cond1Wire: 'HVAC_HP3_DIRTY',
      cond2Wire: 'HVAC_HP4_DIRTY',
      condFanTitle: '冷凝风机 (M24)',
      condFanWire: 'FR24_NC',
      condRevWire: 'HVAC_COND_REV2',
      condFanTip: '冷凝风机 M24 / FR24 (4.3A, 过热/过流/不平衡/缺相) — 点击设定保护',
      filter1Wire: 'HVAC_FILTER3_CLOG',
      filter2Wire: 'HVAC_FILTER4_CLOG',
      evapWire: 'HVAC_EVAP2_DIRTY',
      evapRevWire: 'HVAC_EVAP_REV2',
      filter1Name: '干燥过滤3',
      cap1Name: '毛细管3',
      filter2Name: '干燥过滤4',
      cap2Name: '毛细管4',
      sep1Name: '气液分离3',
      sep2Name: '气液分离4',
      evapFanName: '蒸发风机 (M21/M22)',
      evapFanWire: 'FR21_NC',
      evapFanTip: '蒸发风机 M21/M22 / FR21 (过热/过流/不平衡/缺相) — 点击设定保护',
      preheatWire: 'HVAC_FT23_OT',
      preheatTip: '空气预热器 DR21/DR22 & FT23超温 (70±5℃) — 点击设定故障',
      comp1Name: '压缩机2-1 (M26)',
      comp1Wire: 'KM26_MAIN_U',
      comp1FaWire: 'FA26_NC',
      comp2FaWire: 'FA27_NC',
      comp1Fault: result.hvac.comp21Fault,
      comp1Current: result.hvac.comp21Current,
      comp2Name: '压缩机2-2 (M27)',
      comp2Wire: 'HVAC_LP4_LEAK',
      pipe1Wire: 'HVAC_LP3_LEAK',
      pipe2Wire: 'HVAC_LP4_LEAK',
      ftTripped: !!(ref.ft23Tripped || ref.ft24Tripped),
      hp1Tag: 'HP3', hp1Wire: 'HVAC_HP3_DIRTY', hp1Tip: '冷凝器3灰尘脏堵 & HP3 (2.9±0.1MPa断)',
      lp1Tag: 'LP3', lp1Wire: 'HVAC_LP3_LEAK', lp1Tip: '系统3冷媒漏点/加多/加少 & LP3 (0.19±0.05MPa断)',
      hp2Tag: 'HP4', hp2Wire: 'HVAC_HP4_DIRTY', hp2Tip: '冷凝器4灰尘脏堵 & HP4 (2.9±0.1MPa断)',
      lp2Tag: 'LP4', lp2Wire: 'HVAC_LP4_LEAK', lp2Tip: '系统4冷媒漏点/加多/加少 & LP4 (0.19±0.05MPa断)',
      chainText: 'M24: 566 → FR24 → KM24   ｜   M26: 387 → FP21(HP3/LP3) → 389 → KM26   ｜   DR21: 67 → FT23(70±5℃) → 68 → KM28',
      probes: ['566', '387', '389', '487', '489', '67', '68', 'PE']
    } : {
      title: '1号空调机组制冷循环与机电联锁图 (KLD-29)',
      cond1Title: '冷凝器 1 (系统1)',
      cond2Title: '冷凝器 2 (系统2)',
      cond1Wire: 'HVAC_HP1_DIRTY',
      cond2Wire: 'HVAC_HP2_DIRTY',
      condFanTitle: '冷凝风机 (M14)',
      condFanWire: 'FR14_NC',
      condRevWire: 'HVAC_COND_REV1',
      condFanTip: '冷凝风机 M14 / FR14 (4.3A, 过热/过流/不平衡/缺相) — 点击设定保护',
      filter1Wire: 'HVAC_FILTER1_CLOG',
      filter2Wire: 'HVAC_FILTER2_CLOG',
      evapWire: 'HVAC_EVAP1_DIRTY',
      evapRevWire: 'HVAC_EVAP_REV1',
      filter1Name: '干燥过滤1',
      cap1Name: '毛细管1',
      filter2Name: '干燥过滤2',
      cap2Name: '毛细管2',
      sep1Name: '气液分离1',
      sep2Name: '气液分离2',
      evapFanName: '蒸发风机 (M11/M12)',
      evapFanWire: 'FR11_NC',
      evapFanTip: '蒸发风机 M11/M12 / FR11 (过热/过流/不平衡/缺相) — 点击设定保护',
      preheatWire: 'HVAC_FT13_OT',
      preheatTip: '空气预热器 DR11/DR12 & FT13超温 (70±5℃) — 点击设定故障',
      comp1Name: '压缩机1-1 (M16)',
      comp1Wire: 'KM16_MAIN_U',
      comp1FaWire: 'FA16_NC',
      comp2FaWire: 'FA17_NC',
      comp1Fault: result.hvac.comp11Fault,
      comp1Current: result.hvac.comp11Current,
      comp2Name: '压缩机1-2 (M17)',
      comp2Wire: 'HVAC_LP2_LEAK',
      pipe1Wire: 'HVAC_LP1_LEAK',
      pipe2Wire: 'HVAC_LP2_LEAK',
      ftTripped: !!(ref.ft13Tripped || ref.ft14Tripped),
      hp1Tag: 'HP1', hp1Wire: 'HVAC_HP1_DIRTY', hp1Tip: '冷凝器1灰尘脏堵 & HP1 (2.9±0.1MPa断)',
      lp1Tag: 'LP1', lp1Wire: 'HVAC_LP1_LEAK', lp1Tip: '系统1冷媒漏点/加多/加少 & LP1 (0.19±0.05MPa断)',
      hp2Tag: 'HP2', hp2Wire: 'HVAC_HP2_DIRTY', hp2Tip: '冷凝器2灰尘脏堵 & HP2 (2.9±0.1MPa断)',
      lp2Tag: 'LP2', lp2Wire: 'HVAC_LP2_LEAK', lp2Tip: '系统2冷媒漏点/加多/加少 & LP2 (0.19±0.05MPa断)',
      chainText: 'M14: 556 → FR14 → KM14   ｜   M16: 187 → FP11(HP1/LP1) → 189 → KM16   ｜   DR11: 63 → FT13(70±5℃) → 64 → KM18',
      probes: ['556', '187', '189', '287', '289', '63', '64', 'PE']
    };

    var s = '';
    s += drawZoneTitle(cfg.title);

    // 车顶室外环境温度状态框 (位于冷凝器正上方空白区)
    var envCol = ref.envHpTrip ? '#ef4444' : (ref.envLpTrip ? '#38bdf8' : (ref.ambientTemp >= 42 ? '#f59e0b' : '#22c55e'));
    var envBg = ref.envHpTrip ? 'rgba(127,29,29,0.45)' : (ref.envLpTrip ? 'rgba(12,74,110,0.45)' : 'rgba(15,23,42,0.88)');
    var envLine2 = ref.envHpTrip
      ? '⚠ 高温超压 · HP保护断开!'
      : (ref.envLpTrip
        ? '❄ 低温低压 · LP保护断开!'
        : ((!s1.running && !s2.running)
          ? ('静态平衡 ' + ref.staticPressureMPa.toFixed(2) + ' MPa')
          : ('散热正常 · 压机 ' + ref.ratedCompA.toFixed(1) + 'A')));
    s += '<rect x="620" y="12" width="210" height="44" rx="6" fill="' + envBg + '" stroke="' + envCol + '" stroke-width="1.5"/>';
    s += '<text x="725" y="30" text-anchor="middle" fill="#e2e8f0" font-size="11" font-weight="700" font-family="monospace">车顶室外环境：' + ref.ambientTemp + '℃</text>';
    s += '<text x="725" y="46" text-anchor="middle" fill="' + envCol + '" font-size="9.5" font-weight="700">' + esc(envLine2) + '</text>';

    // 系统1管路 (上回路 — 全部铜管可点击设漏点/加多/加少!)
    var pipe1Hot = s1.running ? 'pipe-flow-hot' : '';
    var pipe1Cold = s1.running ? 'pipe-flow-cold' : '';
    var pipe1Liq = s1.running ? 'pipe-flow-liq' : '';
    var col1Hot = s1.running ? ((s1.dirty || s1.condDust === 'dust_mid' || s1.chargeMode === 'overcharge') ? '#ff2e63' : '#ef4444') : '#475569';
    var col1Liq = s1.running ? '#f59e0b' : '#475569';
    var col1Cold = s1.running ? '#38bdf8' : '#475569';
    var p1Bad = !_blindMode && (s1.leaked || s1.chargeMode === 'undercharge' || s1.chargeMode === 'overcharge');
    s += '<g class="wire-group" data-wire-id="' + cfg.pipe1Wire + '"><title>制冷铜管1 — 点击设定漏点泄漏 / 制冷剂加多 / 加少</title>';
    s += '<path d="M210,92 L620,92" fill="none" stroke="transparent" stroke-width="14"/>';
    s += '<path d="M210,92 L620,92" fill="none" stroke="' + col1Hot + '" stroke-width="3.2" class="' + pipe1Hot + '"/>';
    s += '<path d="M620,142 L588,142" fill="none" stroke="' + col1Liq + '" stroke-width="2.8" class="' + pipe1Liq + '"/>';
    s += '<path d="M506,142 L476,142 L476,166" fill="none" stroke="' + col1Liq + '" stroke-width="2.8" class="' + pipe1Liq + '"/>';
    s += '<path d="M476,166 L440,166 L440,204" fill="none" stroke="' + col1Cold + '" stroke-width="2.8" class="' + pipe1Cold + '"/>';
    s += '<path d="M384,204 L384,152 L184,152 L184,118" fill="none" stroke="' + col1Cold + '" stroke-width="2.8" class="' + pipe1Cold + '"/>';
    if (p1Bad) {
      var p1Txt = s1.leaked ? '💧铜管漏点!' : (s1.chargeMode === 'overcharge' ? '↑冷媒过量' : '↓冷媒不足');
      s += '<rect x="372" y="74" width="66" height="16" rx="3" fill="' + (s1.leaked ? '#7f1d1d' : '#78350f') + '" stroke="' + (s1.leaked ? '#ef4444' : '#f59e0b') + '" stroke-width="1"/>'
        + '<text x="405" y="85.5" text-anchor="middle" fill="#fff" font-size="8.5" font-weight="700">' + p1Txt + '</text>';
    }
    s += '</g>';

    // 系统2管路 (下回路 — 全部铜管可点击设漏点/加多/加少!)
    var pipe2Hot = s2.running ? 'pipe-flow-hot' : '';
    var pipe2Cold = s2.running ? 'pipe-flow-cold' : '';
    var pipe2Liq = s2.running ? 'pipe-flow-liq' : '';
    var col2Hot = s2.running ? ((s2.dirty || s2.condDust === 'dust_mid' || s2.chargeMode === 'overcharge') ? '#ff2e63' : '#ef4444') : '#475569';
    var col2Liq = s2.running ? '#f59e0b' : '#475569';
    var col2Cold = s2.running ? '#38bdf8' : '#475569';
    var p2Bad = !_blindMode && (s2.leaked || s2.chargeMode === 'undercharge' || s2.chargeMode === 'overcharge');
    s += '<g class="wire-group" data-wire-id="' + cfg.pipe2Wire + '"><title>制冷铜管2 — 点击设定漏点泄漏 / 制冷剂加多 / 加少</title>';
    s += '<path d="M210,378 L620,378" fill="none" stroke="transparent" stroke-width="14"/>';
    s += '<path d="M210,378 L620,378" fill="none" stroke="' + col2Hot + '" stroke-width="3.2" class="' + pipe2Hot + '"/>';
    s += '<path d="M620,328 L588,328" fill="none" stroke="' + col2Liq + '" stroke-width="2.8" class="' + pipe2Liq + '"/>';
    s += '<path d="M506,328 L476,328 L476,304" fill="none" stroke="' + col2Liq + '" stroke-width="2.8" class="' + pipe2Liq + '"/>';
    s += '<path d="M476,304 L440,304 L440,266" fill="none" stroke="' + col2Cold + '" stroke-width="2.8" class="' + pipe2Cold + '"/>';
    s += '<path d="M384,266 L384,322 L184,322 L184,352" fill="none" stroke="' + col2Cold + '" stroke-width="2.8" class="' + pipe2Cold + '"/>';
    if (p2Bad) {
      var p2Txt = s2.leaked ? '💧铜管漏点!' : (s2.chargeMode === 'overcharge' ? '↑冷媒过量' : '↓冷媒不足');
      s += '<rect x="372" y="382" width="66" height="16" rx="3" fill="' + (s2.leaked ? '#7f1d1d' : '#78350f') + '" stroke="' + (s2.leaked ? '#ef4444' : '#f59e0b') + '" stroke-width="1"/>'
        + '<text x="405" y="393.5" text-anchor="middle" fill="#fff" font-size="8.5" font-weight="700">' + p2Txt + '</text>';
    }
    s += '</g>';

    // 冷凝器 (三档灰尘脏堵分级显示 + 均可点击)
    function dustSub(mode, base) {
      if (_blindMode) return base;
      if (mode === 'open') return '重度全堵! ' + base;
      if (mode === 'dust_mid') return '中度灰尘 ' + base;
      if (mode === 'dust_light') return '轻微灰尘 ' + base;
      return base;
    }
    var cond1Col = (!_blindMode && s1.dirty) ? 'fault' : ((!_blindMode && (s1.condDust === 'dust_mid' || s1.condDust === 'dust_light')) ? 'warn' : (s1.running ? 'on' : ''));
    s += '<g class="wire-group" data-wire-id="' + cfg.cond1Wire + '"><title>' + cfg.cond1Title + ' — 点击设定轻微/中度/重度灰尘</title>';
    s += drawBox(620, 74, 210, 78, cfg.cond1Title, dustSub(s1.condDust, 'HP ' + s1.hpMPa.toFixed(2) + ' MPa'), cond1Col);
    s += '</g>';
    for (var cx1 = 656; cx1 <= 796; cx1 += 35) {
      s += '<line x1="' + cx1 + '" y1="80" x2="' + cx1 + '" y2="146" stroke="rgba(148,163,184,0.22)" stroke-width="1"/>';
    }
    var cond2Col = (!_blindMode && s2.dirty) ? 'fault' : ((!_blindMode && (s2.condDust === 'dust_mid' || s2.condDust === 'dust_light')) ? 'warn' : (s2.running ? 'on' : ''));
    s += '<g class="wire-group" data-wire-id="' + cfg.cond2Wire + '"><title>' + cfg.cond2Title + ' — 点击设定轻微/中度/重度灰尘</title>';
    s += drawBox(620, 318, 210, 78, cfg.cond2Title, dustSub(s2.condDust, 'HP ' + s2.hpMPa.toFixed(2) + ' MPa'), cond2Col);
    s += '</g>';
    for (var cx2 = 656; cx2 <= 796; cx2 += 35) {
      s += '<line x1="' + cx2 + '" y1="324" x2="' + cx2 + '" y2="390" stroke="rgba(148,163,184,0.22)" stroke-width="1"/>';
    }

    // KLD-29 单台冷凝风机居中布置 + 点击反转标签
    var condSpin = ref.condFanOn ? (ref.condRev ? 'fan-spin-rev-fast' : 'fan-spin-fast') : '';
    var condLbl = ref.condFanOn ? (ref.condRev ? '↺ 反转! 跳HP' : '运行 (4.3A)') : (ref.condRev ? '↺ 反转故障' : '停转');
    s += '<g class="wire-group" data-wire-id="' + cfg.condFanWire + '"><title>' + cfg.condFanTip + '</title>';
    s += drawFanIcon(725, 212, 34, condSpin, cfg.condFanTitle, condLbl, ref.condFanOn, !!ref.condRev);
    s += '</g>';
    s += '<g class="wire-group" data-wire-id="' + cfg.condRevWire + '" transform="translate(725,296)"><title>点击设置冷凝风机反转故障</title>'
      + '<rect x="-34" y="-8" width="68" height="16" rx="3" fill="' + (ref.condRev ? '#7c2d12' : '#0f172a') + '" stroke="' + (ref.condRev ? '#f97316' : '#475569') + '" stroke-width="1"/>'
      + '<text y="3.5" text-anchor="middle" fill="' + (ref.condRev ? '#ffedd5' : '#94a3b8') + '" font-size="8.5" font-weight="700">' + (ref.condRev ? '↺ 冷凝已反转' : '↺ 反转设故') + '</text></g>';

    // 干燥过滤器 & 毛细管 (均支持 半堵塞 / 全堵塞!)
    function filtSub(ev) {
      if (_blindMode) return '';
      if (ev.clogged) return '全堵塞!';
      if (ev.halfClog) return '半堵(温差)';
      return '';
    }
    s += '<g class="wire-group" data-wire-id="' + cfg.filter1Wire + '"><title>' + cfg.filter1Name + ' — 点击设定半堵塞 / 全堵塞</title>';
    s += drawBox(506, 127, 82, 30, cfg.filter1Name, filtSub(s1), (!_blindMode && (s1.clogged || s1.halfClog)) ? (s1.clogged ? 'fault' : 'warn') : '', 4);
    s += '<circle cx="476" cy="176" r="9" fill="#0b1322" stroke="' + col1Cold + '" stroke-width="1.8"/>';
    s += '<text class="probe-label" x="492" y="180" text-anchor="start" style="font-size:9.5px;fill:#94a3b8;">' + cfg.cap1Name + '</text></g>';

    s += '<g class="wire-group" data-wire-id="' + cfg.filter2Wire + '"><title>' + cfg.filter2Name + ' — 点击设定半堵塞 / 全堵塞</title>';
    s += drawBox(506, 313, 82, 30, cfg.filter2Name, filtSub(s2), (!_blindMode && (s2.clogged || s2.halfClog)) ? (s2.clogged ? 'fault' : 'warn') : '', 4);
    s += '<circle cx="476" cy="294" r="9" fill="#0b1322" stroke="' + col2Cold + '" stroke-width="1.8"/>';
    s += '<text class="probe-label" x="492" y="298" text-anchor="start" style="font-size:9.5px;fill:#94a3b8;">' + cfg.cap2Name + '</text></g>';

    // 中央蒸发器 (可点击设三档灰尘!)
    var evapCls = (!_blindMode && ref.evapDust === 'open') ? 'fault' : ((!_blindMode && (ref.evapDust === 'dust_mid' || ref.evapDust === 'dust_light')) ? 'warn' : ((ref.preheat1On || ref.preheat2On) ? 'warn' : ((s1.running || s2.running) ? 'on' : '')));
    s += '<g class="wire-group" data-wire-id="' + cfg.evapWire + '"><title>蒸发器 — 点击设定轻微/中度/重度灰尘</title>';
    s += drawBox(362, 204, 102, 62, '蒸发器', dustSub(ref.evapDust, '出风 ' + ref.supplyTempC.toFixed(1) + '℃'), evapCls, 6);
    s += '</g>';

    // 气液分离器
    s += '<g transform="translate(326,152)"><polygon points="-14,-13 14,-13 14,5 0,15 -14,5" fill="#0f172a" stroke="' + col1Cold + '" stroke-width="1.6"/><text class="probe-label" y="-19" text-anchor="middle" style="font-size:9px;fill:#94a3b8;">' + cfg.sep1Name + '</text></g>';
    s += '<g transform="translate(326,322)"><polygon points="-14,-13 14,-13 14,5 0,15 -14,5" fill="#0f172a" stroke="' + col2Cold + '" stroke-width="1.6"/><text class="probe-label" y="28" text-anchor="middle" style="font-size:9px;fill:#94a3b8;">' + cfg.sep2Name + '</text></g>';

    // 空气预热器 (明确标注 70±5℃ 超温保护!)
    var phOn = ref.preheat1On || ref.preheat2On;
    var phStroke = cfg.ftTripped ? '#f59e0b' : (phOn ? '#ef4444' : '#64748b');
    s += '<g class="wire-group" data-wire-id="' + cfg.preheatWire + '"><title>' + cfg.preheatTip + '</title>';
    s += '<rect x="232" y="182" width="38" height="82" rx="6" fill="' + (phOn ? 'rgba(239,68,68,0.16)' : '#0f172a') + '" stroke="' + phStroke + '" stroke-width="1.6"/>';
    s += '<path d="M242,193 L260,204 L242,215 L260,226 L242,237 L260,248 L242,254" fill="none" stroke="' + phStroke + '" stroke-width="2.1"/>';
    s += '<text class="probe-label" x="251" y="279" text-anchor="middle" style="font-size:9.5px;">预热器</text>';
    s += '<text class="probe-label" x="251" y="292" text-anchor="middle" style="font-size:8.2px;fill:' + (cfg.ftTripped ? '#fbbf24' : (phOn ? '#fca5a5' : '#94a3b8')) + ';">' + (cfg.ftTripped ? '70±5℃断!' : (phOn ? '加热中' : '70±5℃')) + '</text></g>';

    // 左侧蒸发风机 + 点击反转标签
    var evapSpin = ref.evapFanSpeed === 2 ? (ref.evapRev ? 'fan-spin-rev-fast' : 'fan-spin-fast') : (ref.evapFanSpeed === 1 ? (ref.evapRev ? 'fan-spin-rev-slow' : 'fan-spin-slow') : '');
    var evapLbl = ref.evapRev ? (ref.evapFanSpeed > 0 ? '↺ 反转! 结霜/超温' : '↺ 反转故障') : (ref.evapFanSpeed === 2 ? '强风运行' : (ref.evapFanSpeed === 1 ? '弱风运行' : '停机'));
    s += '<g class="wire-group" data-wire-id="' + cfg.evapFanWire + '"><title>' + cfg.evapFanTip + '</title>';
    s += drawFanIcon(92, 232, 42, evapSpin, cfg.evapFanName, evapLbl, ref.evapFanSpeed > 0, !!ref.evapRev);
    s += '</g>';
    s += '<g class="wire-group" data-wire-id="' + cfg.evapRevWire + '" transform="translate(92,324)"><title>点击设置蒸发风机反转故障</title>'
      + '<rect x="-34" y="-8" width="68" height="16" rx="3" fill="' + (ref.evapRev ? '#7c2d12' : '#0f172a') + '" stroke="' + (ref.evapRev ? '#f97316' : '#475569') + '" stroke-width="1"/>'
      + '<text y="3.5" text-anchor="middle" fill="' + (ref.evapRev ? '#ffedd5' : '#94a3b8') + '" font-size="8.5" font-weight="700">' + (ref.evapRev ? '↺ 蒸发已反转' : '↺ 反转设故') + '</text></g>';

    // 双涡旋压缩机 + 实时电流 + 可点击 FA 热保护徽标 (过热/过流/不平衡/缺相)
    var c1A = (typeof s1.currentA === 'number' ? s1.currentA : ref.ratedCompA);
    var c2A = (typeof s2.currentA === 'number' ? s2.currentA : ref.ratedCompA);
    var comp1Sub = cfg.comp1Fault
      ? ('缺相 ' + cfg.comp1Current.toFixed(1) + 'A!')
      : ((!s1.hpSwitchClosed || !s1.lpSwitchClosed)
        ? 'HP/LP保护断'
        : (s1.running ? ('运行 ' + c1A.toFixed(1) + 'A') : '停机'));
    var comp2Sub = (!s2.hpSwitchClosed || !s2.lpSwitchClosed)
      ? 'HP/LP保护断'
      : (s2.running ? ('运行 ' + c2A.toFixed(1) + 'A') : '停机');
    s += drawScrollComp(184, 92, 26, cfg.comp1Name, comp1Sub, s1.running, cfg.comp1Fault, cfg.comp1Wire);
    s += '<g class="wire-group" data-wire-id="' + cfg.comp1FaWire + '" transform="translate(115,123)"><title>' + cfg.comp1FaWire + ' 热保护 (过热/过流/不平衡/缺相)</title>'
      + '<rect x="-32" y="-8" width="64" height="15" rx="3" fill="#0f172a" stroke="#38bdf8" stroke-width="0.9"/>'
      + '<text y="3" text-anchor="middle" fill="#bae6fd" font-size="8" font-weight="700">' + cfg.comp1FaWire.replace('_NC', '') + ' 热保护</text></g>';
    s += drawPressureSwitch(296, 92, cfg.hp1Tag, s1.hpMPa, s1.hpSwitchClosed, cfg.hp1Wire, cfg.hp1Tip);
    s += drawPressureSwitch(244, 152, cfg.lp1Tag, s1.lpMPa, s1.lpSwitchClosed, cfg.lp1Wire, cfg.lp1Tip);

    s += drawScrollComp(184, 378, 26, cfg.comp2Name, comp2Sub, s2.running, false, cfg.comp2Wire);
    s += '<g class="wire-group" data-wire-id="' + cfg.comp2FaWire + '" transform="translate(115,409)"><title>' + cfg.comp2FaWire + ' 热保护 (过热/过流/不平衡/缺相)</title>'
      + '<rect x="-32" y="-8" width="64" height="15" rx="3" fill="#0f172a" stroke="#38bdf8" stroke-width="0.9"/>'
      + '<text y="3" text-anchor="middle" fill="#bae6fd" font-size="8" font-weight="700">' + cfg.comp2FaWire.replace('_NC', '') + ' 热保护</text></g>';
    s += drawPressureSwitch(296, 378, cfg.hp2Tag, s2.hpMPa, s2.hpSwitchClosed, cfg.hp2Wire, cfg.hp2Tip);
    s += drawPressureSwitch(244, 322, cfg.lp2Tag, s2.lpMPa, s2.lpSwitchClosed, cfg.lp2Wire, cfg.lp2Tip);

    // 底部 KLD-29 保护阈值与电气联锁测点条
    s += '<rect x="24" y="436" width="852" height="106" rx="8" fill="rgba(15,23,42,0.92)" stroke="#334155"/>';
    s += '<text x="42" y="458" fill="#7dd3fc" font-size="11" font-weight="700">HP: 2.9±0.1MPa断/2.4±0.15MPa通 ｜ LP: 0.19±0.05MPa断/0.32±0.05MPa通 ｜ 预热器超温: 70±5℃断 ｜ 压机8.0A(热继13.2A)</text>';
    s += '<text x="42" y="481" fill="#cbd5e1" font-size="10.5" font-family="monospace">' + cfg.chainText + '</text>';

    for (var pi = 0; pi < cfg.probes.length; pi++) {
      var pid = cfg.probes[pi];
      s += drawProbePoint(pid, 90 + pi * 100, 508, pid === 'PE' ? 'PE地' : pid, state._probes, 'bottom');
    }

    return { vb: '0 0 900 560', svg: s };
  }

  function renderHvacCycle(state, result) {
    return renderHvacCycleUnit(state, result, 1);
  }

  function renderHvacCycle2(state, result) {
    return renderHvacCycleUnit(state, result, 2);
  }

  // ==================== 视图 7: DC110V 母线分段 (+142 / +113 / +121 / +111) 与辅助电源 (1E-8E) ====================
  function renderDc110Load(state, result) {
    var aux = result.dcAux || {};
    var s = '';
    s += drawZoneTitle('DC110V 蓄电池、分段母线(+121/+113/+111)与直流负载');

    s += drawBox(24, 98, 114, 102, '蓄电池组', state.controls.battVoltage + 'V (<92V断开)', result.dc110.underVoltCutoff ? 'fault' : 'on');
    s += drawWire('+110', [[138, 122], [190, 122]], result, { lx: 164, ly: 112, width: 3.2 });
    s += drawWire('-110', [[138, 176], [190, 176]], result, { lx: 152, ly: 192, anchor: 'end', width: 3.2 });
    s += drawBreaker('Q30', 216, 122, state, result);
    s += drawBreaker('Q20', 216, 176, state, result);
    s += drawWire('+142', [[242, 122], [292, 122]], result, { lx: 267, ly: 112, width: 3 });

    // KM4 欠压保护接触器
    s += '<rect x="292" y="108" width="44" height="28" rx="4" fill="' + (result.dc110.underVoltCutoff ? '#2e0d12' : '#0e221b') + '" stroke="' + (result.dc110.underVoltCutoff ? '#ef4444' : '#22c55e') + '" stroke-width="1.4"/>';
    s += '<text x="314" y="126" text-anchor="middle" fill="#e2e8f0" font-size="9.5" font-family="monospace">KM4</text>';

    // 独立负载总母线 +121 (原图 2E: KM4后供 Q9/Q10/Q38)
    s += drawWire('+121', [[336, 122], [858, 122]], result, { lx: 690, ly: 112, width: 3.2 });
    s += drawWire('-111', [[242, 176], [858, 176]], result, { lx: 690, ly: 192, width: 3.0 });

    // 控制支母线: (KM4后+121) OR (外部+110 → Q44常分应急) → +113 → Q19(16A) → +111 (供 Q36/Q35)
    s += '<line x1="164" y1="122" x2="164" y2="240" stroke="' + wireVisual('+110', result).color + '" stroke-width="2.2"/>';
    s += drawBreaker('Q44', 216, 240, state, result);
    s += '<line x1="164" y1="240" x2="190" y2="240" stroke="' + wireVisual('+110', result).color + '" stroke-width="2.2"/>';
    s += '<path d="M352,122 L352,158 L276,158 L276,240" fill="none" stroke="' + wireVisual('+121', result).color + '" stroke-width="2.2"/>';
    s += '<circle cx="276" cy="240" r="3" fill="' + wireVisual('+113', result).color + '"/>';
    s += drawWire('+113', [[242, 240], [288, 240]], result, { lx: 264, ly: 228, anchor: 'end' });
    s += drawBreaker('Q19', 314, 240, state, result);
    s += drawWire('+111', [[340, 240], [340, 200], [508, 200]], result, { lx: 368, ly: 214, width: 2.6 });

    // 上排支路: Q36/Q35 严格接在 +111 控制母线(y=200)；Q9/Q10/Q38 严格接在 +121 负载母线(y=122)!
    var drawLoadCol = function (x, topY, bkId, wirePosId, wireNegId, boxTitle, boxSub, boxCls, kmTag) {
      s += '<line x1="' + x + '" y1="' + topY + '" x2="' + x + '" y2="226" stroke="' + wireVisual(wirePosId, result).color + '" stroke-width="2.2"/>';
      s += drawBreaker(bkId, x, 240, state, result, { labelPos: 'left' });
      if (kmTag) {
        s += '<line x1="' + x + '" y1="254" x2="' + x + '" y2="274" stroke="' + wireVisual(wirePosId, result).color + '" stroke-width="2.2"/>';
        s += '<rect x="' + (x - 20) + '" y="274" width="40" height="16" rx="3" fill="#0f172a" stroke="#60a5fa" stroke-width="1.1"/>';
        s += '<text x="' + x + '" y="285" text-anchor="middle" fill="#bae6fd" font-size="8" font-family="monospace">' + kmTag + '</text>';
        s += '<line x1="' + x + '" y1="290" x2="' + x + '" y2="306" stroke="' + wireVisual(wirePosId, result).color + '" stroke-width="2.2"/>';
      } else {
        s += '<line x1="' + x + '" y1="254" x2="' + x + '" y2="306" stroke="' + wireVisual(wirePosId, result).color + '" stroke-width="2.2"/>';
      }
      if (wireNegId) {
        s += '<line x1="' + (x + 28) + '" y1="176" x2="' + (x + 28) + '" y2="306" stroke="' + wireVisual(wireNegId, result).color + '" stroke-width="2.2"/>';
      }
      s += drawBox(x - 42, 306, 94, 50, boxTitle, boxSub, boxCls);
    };

    drawLoadCol(404, 200, 'Q36', '+130', null, 'CDQ 控制', aux.cdqCtrl ? '正常' : '停充!', aux.cdqCtrl ? 'on' : 'warn', null);
    drawLoadCol(508, 200, 'Q35', '+135', null, 'NBQ 控制', aux.nbqCtrl ? '正常' : '停逆变!', aux.nbqCtrl ? 'on' : 'fault', null);
    drawLoadCol(612, 122, 'Q9', '+101', '-101', '半夜灯 (+101)', result.dc110.halfLightOn ? '点亮' : '熄灭', result.dc110.halfLightOn ? 'on' : '', 'KM5');
    drawLoadCol(716, 122, 'Q10', '+103', '-103', '终夜灯 (+103)', result.dc110.fullLightOn ? '点亮' : '熄灭', result.dc110.fullLightOn ? 'on' : '', 'KM6');
    drawLoadCol(820, 122, 'Q38', '+140', '-140', '单相逆变器', result.dc110.czPowerOk ? '220V正常' : '异常停机', result.dc110.czPowerOk ? 'on' : 'fault', null);

    // 下排在线小保险/开关馈电短线: DY2(FU15) / DY3(FU24) / ZWY(FU12) / 应急灯(Q31) / 视频监控(Q89)
    var drawInlineFeed = function (cx, tag, ok, bkId) {
      var col = ok ? '#ef4444' : '#64748b';
      var openTag = bkId ? '<g class="probe-node" data-breaker-id="' + esc(bkId) + '"><title>' + esc(bkId) + ' — 点击合分/复位</title>' : '';
      var closeTag = bkId ? '</g>' : '';
      s += '<line x1="' + cx + '" y1="368" x2="' + cx + '" y2="374" stroke="' + col + '" stroke-width="2"/>';
      s += openTag;
      s += '<rect x="' + (cx - 18) + '" y="374" width="36" height="14" rx="3" fill="#0f172a" stroke="' + col + '" stroke-width="1.2"/>';
      s += '<text x="' + cx + '" y="384" text-anchor="middle" fill="' + (ok ? '#e2e8f0' : '#fca5a5') + '" font-size="8.5" font-family="monospace">' + esc(tag) + '</text>';
      s += closeTag;
      s += '<line x1="' + cx + '" y1="388" x2="' + cx + '" y2="396" stroke="' + col + '" stroke-width="2"/>';
    };

    s += '<g class="wire-group" data-wire-id="FU15_FUSE"><title>FU15(3A) / DY2 尾灯48V电源 — 点击设故障</title>';
    drawInlineFeed(100, 'FU15', aux.dy2_48v);
    s += drawBox(24, 396, 152, 58, 'DY2 尾灯电源', aux.dy2_48v ? '+48V1 正常' : '失电无48V!', aux.dy2_48v ? 'on' : 'warn');
    s += '</g>';

    s += '<g class="wire-group" data-wire-id="FU24_FUSE"><title>FU24(3A) / DY3 列尾48V电源 — 点击设故障</title>';
    drawInlineFeed(270, 'FU24', aux.dy3_48v);
    s += drawBox(194, 396, 152, 58, 'DY3 列尾电源', aux.dy3_48v ? '+48V3 正常' : '失电无48V!', aux.dy3_48v ? 'on' : 'warn');
    s += '</g>';

    s += '<g class="wire-group" data-wire-id="FU12_FUSE"><title>FU12(1A) / ZWY 轴温仪 — 点击设故障</title>';
    drawInlineFeed(437, 'FU12', aux.zwy);
    s += drawBox(364, 396, 146, 58, 'ZWY 轴温仪', aux.zwy ? '供电正常' : '失电!', aux.zwy ? 'on' : 'warn');
    s += '</g>';

    var q31On = !!(result.wireStatus['+108'] && result.wireStatus['+108'].energized);
    var q89On = !!(result.wireStatus['+189'] && result.wireStatus['+189'].energized);
    drawInlineFeed(604, 'Q31', q31On, 'Q31');
    s += '<g class="wire-group" data-wire-id="+131"><title>+131 应急灯输出线 — 点击设故障</title>';
    s += drawBox(528, 396, 152, 58, '应急灯 KM7', aux.emergLight ? '失主电点亮!' : '待机(主电正常)', aux.emergLight ? 'warn' : '');
    s += '</g>';

    drawInlineFeed(775, 'Q89', q89On, 'Q89');
    s += '<g class="wire-group" data-wire-id="+189"><title>+189 视频监控正线 — 点击设故障</title>';
    s += drawBox(698, 396, 154, 58, '视频监控装置', q89On ? '供电中' : '断电', q89On ? 'on' : '');
    s += '</g>';

    // 清晰错位测点 (不压 6A 字，不撞框底边)
    s += drawProbePoint('+110', 160, 122, '', state._probes, 'top');
    s += drawProbePoint('-110', 160, 176, '', state._probes, 'bottom');
    s += drawProbePoint('+121', 456, 122, '+121', state._probes, 'top');
    s += drawProbePoint('+113', 276, 240, '', state._probes, 'bottom');
    s += drawProbePoint('+130', 404, 286, '+130', state._probes, 'right');
    s += drawProbePoint('+135', 508, 286, '+135', state._probes, 'right');
    s += drawProbePoint('+48V1', 100, 488, '+48V1', state._probes, 'bottom');
    s += drawProbePoint('+48V3', 270, 488, '+48V3', state._probes, 'bottom');
    s += drawProbePoint('PE', 44, 526, 'PE地', state._probes, 'right');

    return { vb: '0 0 900 560', svg: s };
  }

  function renderCadView(viewId, state, result, options) {
    var cad = root.TKDG && root.TKDG.cadData;
    if (!cad || !cad.REGIONS[viewId]) return null;
    var reg = cad.REGIONS[viewId];
    var light = !!(options && options.cadLightPaper);
    var cadHref = (root.TKDG && root.TKDG.CAD_IMG_SRC) ? root.TKDG.CAD_IMG_SRC : 'img/cad-blueprint.png';
    var s = '';

    // 背景底纸 (白底原图模式)
    if (light) {
      s += '<rect x="0" y="0" width="1190" height="841" fill="#ffffff"/>';
    }
    // 1:1 原版 CAD 透明底图 (已移除遮罩，各电压裁剪区文字100%锐利可见)
    s += '<image class="cad-base-img' + (light ? ' cad-light-paper' : '') + '" href="' + cadHref + '" x="0" y="0" width="1190" height="841" preserveAspectRatio="none"/>';

    // 1. 动态带电导线层 (精确对齐 CAD 走线，支持 U/V/W 三相分色与支路状态联动，细线防遮挡)
    var badgedFaultIds = {};
    var PHASE_COLORS = {
      u: '#facc15',
      v: '#22c55e',
      w: '#ef4444',
      pos: '#ef4444',
      neg: '#38bdf8'
    };
    cad.WIRES.forEach(function (cw) {
      if (cw.regions.indexOf(viewId) === -1) return;
      var v = wireVisual(cw.id, result, _blindMode);
      var d = cw.pts.map(function (p, i) { return (i === 0 ? 'M' : 'L') + p[0] + ' ' + p[1]; }).join(' ');
      var isFault = !_blindMode && v.st.fault !== 'normal';
      var branchOn = true;
      if (cw.branch) {
        if (cw.branch === 'q11') branchOn = !!result.hvac.q11On;
        else if (cw.branch === 'q21') branchOn = !!result.hvac.q21On;
        else if (cw.branch === 'm16') branchOn = !!(result.hvac.compStatus.m16 || (result.hvac.comp11Fault && result.hvac.q11On));
        else if (cw.branch === 'm26') branchOn = !!(result.hvac.compStatus.m26 || (result.hvac.comp21Fault && result.hvac.q21On));
        else branchOn = !!(result.hvac.compStatus && result.hvac.compStatus[cw.branch]);
      }
      var effEnergized = v.st.energized && branchOn;
      var baseColor = v.color;
      if (cw.phase && PHASE_COLORS[cw.phase] && !isFault && !v.st.danger && effEnergized) {
        baseColor = PHASE_COLORS[cw.phase];
      }
      var strokeCol = effEnergized ? baseColor : (isFault ? v.color : (light ? 'rgba(100,116,139,0.20)' : 'rgba(100,116,139,0.22)'));
      var animCls = (effEnergized && !isFault && !v.st.danger) ? ' cad-wire-flow' : '';
      var op = effEnergized || isFault ? '0.84' : '0.32';
      var mid = cw.pts[Math.floor(cw.pts.length / 2)];
      var wStroke = cw.width || 1.45;
      var titleTxt = _blindMode
        ? (v.w.label + ' · ' + v.w.name + ' — 点击设定故障')
        : (v.w.label + ' · ' + v.w.name + (effEnergized ? ' [' + v.st.voltageLabel + ']' : ' [未投入/失电]') + ' — 点击设定故障');
      s += '<g class="wire-group cad-wire-group" data-wire-id="' + esc(cw.id) + '">'
        + '<title>' + esc(titleTxt) + '</title>'
        + '<path d="' + d + '" fill="none" stroke="transparent" stroke-width="5.5" stroke-linecap="round"/>'
        + '<path class="wire-line' + animCls + (v.st.danger && effEnergized && !_blindMode ? ' wire-danger-pulse' : '') + '" d="' + d + '" fill="none" stroke="' + strokeCol + '" stroke-width="' + wStroke + '" opacity="' + op + '" stroke-linecap="round"' + (v.dash && isFault ? ' stroke-dasharray="' + v.dash + '"' : '') + '/>';
      if (isFault && !badgedFaultIds[cw.id]) {
        badgedFaultIds[cw.id] = true;
        if (v.st.fault === 'open') {
          s += '<g transform="translate(' + mid[0] + ',' + mid[1] + ')"><circle r="4.6" fill="#2a0b10" stroke="#ef4444" stroke-width="1.1"/><path d="M-2.2,-2.2 L2.2,2.2 M2.2,-2.2 L-2.2,2.2" stroke="#fca5a5" stroke-width="1.2"/></g>';
        } else if (v.st.fault === 'high_r') {
          s += '<g transform="translate(' + mid[0] + ',' + mid[1] + ')"><rect x="-11" y="-4.8" width="22" height="9.6" rx="2.5" fill="#332208" stroke="#f59e0b" stroke-width="0.9"/><text y="2.2" text-anchor="middle" fill="#fde68a" font-size="5.6" font-family="monospace">' + esc((v.st.faultObj && v.st.faultObj.resistance || 100) + 'Ω') + '</text></g>';
        } else if (v.st.fault === 'ground' || v.st.fault === 'short') {
          s += '<g transform="translate(' + mid[0] + ',' + mid[1] + ')"><circle r="5.2" fill="#3b0712" stroke="#ff2e63" stroke-width="1.2"/><text y="2.2" text-anchor="middle" fill="#fde047" font-size="6.2" font-weight="700">!</text></g>';
        }
      }
      s += '</g>';
    });

    // 1.5 全图信号/控制/梯形图/传感器实时动态连线层 (驱动自 result.cadSignals)
    var sigs = result.cadSignals || {};
    var sMeta = result.sensorMeta || {};
    if (cad.SIGNAL_WIRES) {
      cad.SIGNAL_WIRES.forEach(function (sw) {
        if (sw.regions && sw.regions.indexOf(viewId) === -1) return;
        var val = sigs[sw.sig];
        var isFault = !_blindMode && val === 'fault';
        var isOn = val === true;
        var d = sw.pts.map(function (p, i) { return (i === 0 ? 'M' : 'L') + p[0] + ' ' + p[1]; }).join(' ');
        var col = isFault ? '#ef4444' : (isOn ? (sw.color || '#38bdf8') : (light ? 'rgba(100,116,139,0.16)' : 'rgba(100,116,139,0.18)'));
        var op = (isOn || isFault) ? '0.84' : '0.32';
        var swW = sw.width || 1.05;
        var anim = (isOn || isFault) ? (sw.noAnim ? '' : ' cad-wire-flow') : '';
        var pulse = isFault ? ' wire-danger-pulse' : '';
        var stTxt = isFault ? '报警/动作!' : (isOn ? 'ON' : 'OFF');
        var tip = (sw.label || sw.sig) + ' [' + stTxt + ']' + (sw.wireId ? ' — 点击设定故障' : '');
        if (sw.wireId) {
          s += '<g class="wire-group cad-wire-group" data-wire-id="' + esc(sw.wireId) + '">'
            + '<title>' + esc(tip) + '</title>'
            + '<path d="' + d + '" fill="none" stroke="transparent" stroke-width="4.2" stroke-linecap="round"/>'
            + '<path class="wire-line' + anim + pulse + '" d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + swW + '" opacity="' + op + '" stroke-linecap="round"/>'
            + '</g>';
        } else {
          s += '<path class="' + (anim + pulse).trim() + '" d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + swW + '" opacity="' + op + '" stroke-linecap="round"><title>' + esc(tip) + '</title></path>';
        }
      });
    }

    // 2. 动态发光器件层 (零遮挡透明边框: normal fill=none; PLC RUN/OFF 置于框顶外侧; HL1~HL6 透光光环)
    cad.COMPONENTS.forEach(function (c) {
      if (c.regions.indexOf(viewId) === -1) return;
      if (c.kind === 'contact') {
        var ctSt = (result.wireStatus && result.wireStatus[c.wireId]) || {};
        var ctFault = !_blindMode && ctSt.fault && ctSt.fault !== 'normal';
        var ctCol = ctFault
          ? (ctSt.fault === 'high_r' ? '#f59e0b' : (ctSt.fault === 'short' ? '#f472b6' : '#ef4444'))
          : (light ? 'rgba(2,132,199,0.85)' : 'rgba(56,189,248,0.80)');
        var ctFill = ctFault
          ? (ctSt.fault === 'high_r' ? 'rgba(245,158,11,0.36)' : (ctSt.fault === 'short' ? 'rgba(244,114,182,0.36)' : 'rgba(239,68,68,0.36)'))
          : (light ? 'rgba(14,165,233,0.14)' : 'rgba(56,189,248,0.14)');
        var ctTip = (c.label || c.wireId) + (ctFault ? ' [' + (ctSt.voltageLabel || ctSt.fault) + ']' : ' [正常]') + ' — 点击设定触头故障(断路/虚接/短路粘连)';
        s += '<g class="wire-group cad-load-node cad-contact-node" data-wire-id="' + esc(c.wireId) + '">'
          + '<title>' + esc(ctTip) + '</title>'
          + '<rect x="' + c.x + '" y="' + c.y + '" width="' + c.w + '" height="' + c.h + '" rx="0.9" fill="' + ctFill + '" stroke="' + ctCol + '" stroke-width="' + (ctFault ? '1.35' : '0.88') + '"' + (ctFault ? ' class="wire-danger-pulse"' : '') + '/>'
          + (ctFault ? '<circle cx="' + (c.x + c.w) + '" cy="' + c.y + '" r="1.4" fill="' + ctCol + '"/>' : '')
          + '</g>';
        return;
      }
      if (c.kind === 'sensor') {
        var sOn = c.sig ? sigs[c.sig] : sigs.dc12Ok;
        var sBad = !_blindMode && (sOn === 'fault' || !sigs.dc12Ok || (c.wireId && result.wireStatus && result.wireStatus[c.wireId] && result.wireStatus[c.wireId].fault !== 'normal'));
        var sCol = sBad ? '#ef4444' : (sOn ? '#22c55e' : '#94a3b8');
        var sFill = sBad ? 'rgba(239,68,68,0.22)' : (sOn ? 'rgba(34,197,94,0.13)' : 'rgba(148,163,184,0.08)');
        var sTip = (sMeta[c.id] || c.label || c.id) + (c.wireId ? ' — 点击设定故障' : '');
        var sRect = '<rect x="' + c.x + '" y="' + c.y + '" width="' + c.w + '" height="' + c.h + '" rx="1.6" fill="' + sFill + '" stroke="' + sCol + '" stroke-width="' + (sBad ? '1.2' : '0.9') + '" opacity="' + (sOn || sBad ? '0.95' : '0.68') + '"/>';
        s += c.wireId
          ? '<g class="wire-group cad-load-node" data-wire-id="' + esc(c.wireId) + '"><title>' + esc(sTip) + '</title>' + sRect + '</g>'
          : '<g class="cad-load-node"><title>' + esc(sTip) + '</title>' + sRect + '</g>';
        return;
      }
      if (c.kind === 'coil') {
        var coVal = c.sig ? sigs[c.sig] : false;
        var coOn = coVal === true;
        var coBad = !_blindMode && coVal === 'fault';
        var coCol = coBad ? '#ef4444' : (coOn ? (c.warm ? '#fb923c' : '#22c55e') : '#94a3b8');
        var coFill = coBad ? 'rgba(239,68,68,0.32)' : (coOn ? (c.warm ? 'rgba(251,146,60,0.36)' : 'rgba(34,197,94,0.32)') : 'rgba(148,163,184,0.08)');
        var coTip = (c.label || c.id) + ' [' + (coBad ? '动作/报警!' : (coOn ? '吸合/励磁' : '释放')) + ']' + (c.wireId ? ' — 点击设定故障' : '');
        var coRect = '<rect x="' + c.x + '" y="' + c.y + '" width="' + c.w + '" height="' + c.h + '" rx="1.0" fill="' + coFill + '" stroke="' + coCol + '" stroke-width="' + (coOn || coBad ? '1.1' : '0.78') + '" opacity="' + (coOn || coBad ? '0.98' : '0.66') + '"/>';
        s += c.wireId
          ? '<g class="wire-group cad-load-node" data-wire-id="' + esc(c.wireId) + '"><title>' + esc(coTip) + '</title>' + coRect + '</g>'
          : '<g><title>' + esc(coTip) + '</title>' + coRect + '</g>';
        return;
      }
      if (c.kind === 'prot_sw') {
        var pVal = c.sig ? sigs[c.sig] : true;
        var pBad = !_blindMode && (pVal === 'fault' || pVal === false || (c.wireId && result.wireStatus && result.wireStatus[c.wireId] && result.wireStatus[c.wireId].fault !== 'normal'));
        var pCol = pBad ? '#ef4444' : '#22c55e';
        var pFill = pBad ? 'rgba(239,68,68,0.24)' : 'rgba(34,197,94,0.09)';
        var pTip = (c.label || c.id) + ' [' + (pBad ? '动作/断开!' : '正常闭合') + ']' + (c.id === 'ST' ? ' ' + (sMeta.ST || '') : '') + (c.wireId ? ' — 点击设定故障' : '');
        var pRect = '<rect x="' + c.x + '" y="' + c.y + '" width="' + c.w + '" height="' + c.h + '" rx="1.4" fill="' + pFill + '" stroke="' + pCol + '" stroke-width="' + (pBad ? '1.2' : '0.75') + '" class="' + (pBad ? 'wire-danger-pulse' : '') + '"/>';
        s += c.wireId
          ? '<g class="wire-group cad-load-node" data-wire-id="' + esc(c.wireId) + '"><title>' + esc(pTip) + '</title>' + pRect + '</g>'
          : '<g><title>' + esc(pTip) + '</title>' + pRect + '</g>';
        return;
      }
      if (c.kind === 'hmi') {
        var hAlive = c.sig ? !!sigs[c.sig] : !!sigs.plcAlive;
        var hCol = hAlive ? '#38bdf8' : '#ef4444';
        var hFill = hAlive ? 'rgba(56,189,248,0.12)' : 'rgba(239,68,68,0.20)';
        s += '<g class="cad-load-node"><title>' + esc((c.label || c.id) + (hAlive ? ' [在线运行]' : ' [失电离线!]')) + '</title>'
          + '<rect x="' + c.x + '" y="' + c.y + '" width="' + c.w + '" height="' + c.h + '" rx="2.0" fill="' + hFill + '" stroke="' + hCol + '" stroke-width="' + (hAlive ? '1.0' : '1.25') + '"/>'
          + '</g>';
        return;
      }
      if (c.kind === 'pushbtn') {
        var pbOn = c.sig ? !!sigs[c.sig] : false;
        var pbCol = pbOn ? (c.danger ? '#ef4444' : '#f59e0b') : (c.danger ? '#f87171' : '#38bdf8');
        var pbFill = pbOn ? (c.danger ? 'rgba(239,68,68,0.36)' : 'rgba(245,158,11,0.32)') : (c.danger ? 'rgba(239,68,68,0.15)' : 'rgba(56,189,248,0.15)');
        s += '<g class="cad-ctrl-node" data-ctrl-action="' + esc(c.action) + '">'
          + '<title>' + esc((c.label || c.id) + (pbOn ? ' [当前: 按下/动作]' : ' [当前: 释放]') + ' — 点击直接切换') + '</title>'
          + '<rect x="' + c.x + '" y="' + c.y + '" width="' + c.w + '" height="' + c.h + '" rx="1.5" fill="' + pbFill + '" stroke="' + pbCol + '" stroke-width="' + (pbOn ? '1.4' : '1.0') + '"/>'
          + '</g>';
        return;
      }
      if (c.kind === 'lamp') {
        var st = result.hl[c.id];
        var col = st === 'green' ? '#22c55e' : (st === 'red' ? '#ef4444' : (st === 'orange' ? '#f97316' : '#64748b'));
        var glow = st === 'off' ? '' : '<circle cx="' + c.x + '" cy="' + c.y + '" r="9.5" fill="' + col + '" opacity="0.24" pointer-events="none"/>';
        s += glow + '<circle cx="' + c.x + '" cy="' + c.y + '" r="5.8" fill="' + (st === 'off' ? 'none' : col) + '" fill-opacity="' + (st === 'off' ? '0' : '0.28') + '" stroke="' + col + '" stroke-width="' + (st === 'off' ? '0.8' : '1.45') + '" opacity="' + (st === 'off' ? '0.55' : '0.98') + '"><title>' + c.id + ': ' + st + '</title></circle>';
        return;
      }
      if (c.kind === 'fuse') {
        var fst = (result.wireStatus && result.wireStatus[c.wireId]) || {};
        var fBad = !_blindMode && fst.fault && fst.fault !== 'normal';
        var fCol = fBad ? '#ef4444' : '#38bdf8';
        s += '<g class="wire-group cad-breaker-node" data-wire-id="' + esc(c.wireId) + '">'
          + '<title>' + esc(c.label + ' — 点击设定开路/熔断故障') + '</title>'
          + '<rect x="' + c.x + '" y="' + c.y + '" width="' + c.w + '" height="' + c.h + '" rx="1.5" fill="' + (fBad ? 'rgba(239,68,68,0.32)' : 'rgba(56,189,248,0.14)') + '" stroke="' + fCol + '" stroke-width="' + (fBad ? '1.35' : '0.95') + '"/>'
          + (fBad ? '<text x="' + (c.x + c.w / 2) + '" y="' + (c.y - 1.5) + '" text-anchor="middle" fill="#fca5a5" font-size="4.8" font-weight="700">断!</text>' : '')
          + '</g>';
        return;
      }
      if (c.kind === 'load_box') {
        var lActive = false;
        if (c.auxKey) lActive = !!(result.dcAux && result.dcAux[c.auxKey]);
        else if (c.branch) lActive = !!(result.hvac && result.hvac.compStatus && result.hvac.compStatus[c.branch]);
        else if (c.acKey) lActive = !!(result.acNeutral && result.acNeutral[c.acKey]);
        var lFault = false;
        if (c.wireId && !_blindMode && result.wireStatus && result.wireStatus[c.wireId]) {
          lFault = result.wireStatus[c.wireId].fault !== 'normal';
        }
        var lCol = lFault ? '#ef4444' : (lActive ? (c.warm ? '#fb923c' : '#22c55e') : '#94a3b8');
        var lFillOp = lFault ? '0.24' : (lActive ? (c.warm ? '0.18' : '0.14') : '0.06');
        var lStrokeW = lFault ? '1.3' : (lActive ? (c.warm ? '1.1' : '1.0') : '0.82');
        var lOp = (lActive || lFault) ? '0.96' : '0.68';
        var lStatusTxt = lFault ? '故障!' : (lActive ? (c.onText || '运行中/供电正常') : (c.offText || '失电/停机'));
        var shape = (typeof c.r === 'number')
          ? '<circle cx="' + c.x + '" cy="' + c.y + '" r="' + c.r + '" fill="' + (lActive || lFault ? lCol : 'none') + '" fill-opacity="' + lFillOp + '" stroke="' + lCol + '" stroke-width="' + lStrokeW + '" opacity="' + lOp + '"/>'
          : '<rect x="' + c.x + '" y="' + c.y + '" width="' + c.w + '" height="' + c.h + '" rx="1.8" fill="' + (lActive || lFault ? lCol : 'none') + '" fill-opacity="' + lFillOp + '" stroke="' + lCol + '" stroke-width="' + lStrokeW + '" opacity="' + lOp + '"/>';
        var tipTxt = (c.label || c.id) + ' [' + lStatusTxt + ']' + (c.wireId ? ' — 点击设定 ' + c.wireId + ' 故障' : '');
        if (c.wireId) {
          s += '<g class="wire-group cad-load-node" data-wire-id="' + esc(c.wireId) + '"><title>' + esc(tipTxt) + '</title>' + shape + '</g>';
        } else {
          s += '<g class="cad-load-node"><title>' + esc(tipTxt) + '</title>' + shape + '</g>';
        }
        return;
      }
      if (c.kind === 'motor') {
        var mRun = !!(result.hvac && result.hvac.compStatus && result.hvac.compStatus[c.branch]);
        var mTrip = (c.branch === 'm16' && result.hvac.comp11Fault) || (c.branch === 'm26' && result.hvac.comp21Fault);
        var mWireFault = c.wireId && !_blindMode && result.wireStatus && result.wireStatus[c.wireId] && result.wireStatus[c.wireId].fault !== 'normal';
        var mBad = mTrip || mWireFault;
        var mCol = mBad ? '#ef4444' : (mRun ? (c.warm ? '#fb923c' : '#22c55e') : '#64748b');
        var mFill = (mRun || mBad) ? mCol : 'none';
        var mFillOp = mBad ? '0.20' : (mRun ? '0.14' : '0');
        var mOp = (mRun || mBad) ? '0.96' : '0.45';
        var mState = mBad ? '故障/跳闸!' : (mRun ? (c.warm ? '加热中' : ('运行' + (c.branch === 'm16' || c.branch === 'm26' ? ' ' + result.refrigeration.ratedCompA.toFixed(1) + 'A' : ''))) : '停机');
        var mShape = (typeof c.r === 'number')
          ? '<circle cx="' + c.x + '" cy="' + c.y + '" r="' + c.r + '" fill="' + mFill + '" fill-opacity="' + mFillOp + '" stroke="' + mCol + '" stroke-width="' + (mBad ? '1.4' : '1.15') + '" opacity="' + mOp + '"/>'
          : '<rect x="' + c.x + '" y="' + c.y + '" width="' + c.w + '" height="' + c.h + '" rx="1.6" fill="' + mFill + '" fill-opacity="' + mFillOp + '" stroke="' + mCol + '" stroke-width="' + (mBad ? '1.3' : '1.05') + '" opacity="' + mOp + '"/>';
        s += '<g class="wire-group cad-load-node" data-wire-id="' + esc(c.wireId || 'U16') + '"><title>' + esc((c.label || c.id) + ' [' + mState + '] — 点击设定故障') + '</title>' + mShape + '</g>';
        return;
      }
      if (c.kind === 'heater') {
        var hKey = c.id.toLowerCase();
        var hObj = (result.heaters && result.heaters[hKey]) || {};
        var hCol = hObj.insulActive ? '#ef4444' : (hObj.openFault ? '#f59e0b' : (hObj.running ? '#fb923c' : '#64748b'));
        var hFill = hObj.insulActive ? 'rgba(239,68,68,0.22)' : (hObj.openFault ? 'rgba(245,158,11,0.16)' : (hObj.running ? 'rgba(251,146,60,0.16)' : 'none'));
        var hBadge = hObj.insulActive ? '漏电!' : (hObj.openFault ? '烧坏' : (hObj.running ? '15A' : ''));
        s += '<g class="wire-group" data-wire-id="' + esc(c.wireId) + '">'
          + '<title>' + esc(c.id + ' 客室电热 (LT DC600V 225W / Tf150℃) — 点击设绝缘不良或烧坏') + '</title>'
          + '<rect x="' + c.x + '" y="' + c.y + '" width="' + c.w + '" height="' + c.h + '" rx="2.5" fill="' + hFill + '" stroke="' + hCol + '" stroke-width="' + (hObj.insulActive || hObj.running ? '1.25' : '0.8') + '"/>'
          + (hBadge ? '<rect x="' + (c.x + c.w / 2 - 9) + '" y="' + (c.y + c.h + 10) + '" width="18" height="7" rx="1.5" fill="rgba(15,23,42,0.88)" stroke="' + hCol + '" stroke-width="0.5"/><text x="' + (c.x + c.w / 2) + '" y="' + (c.y + c.h + 15.3) + '" text-anchor="middle" fill="' + hCol + '" font-size="4.8" font-weight="700">' + esc(hBadge) + '</text>' : '')
          + '</g>';
        return;
      }
      var ok = false;
      var bad = false;
      var badgeTxt = '';
      if (c.kind === 'relay') {
        ok = c.id === 'KM1' ? result.dc600.km1On : result.dc600.km2On;
      } else if (c.kind === 'jyjc') {
        bad = result.dc600.insulFault;
        ok = !bad && !!sigs.main113Ok;
        badgeTxt = bad ? (result.dc600.leakCurrentMa.toFixed(0) + 'mA!') : (ok ? '+113' : '');
      } else if (c.kind === 'nbq1') {
        ok = result.dc600.nbq1Alive; bad = !ok;
      } else if (c.kind === 'nbq2') {
        ok = result.dc600.nbq2Alive; bad = !ok;
      } else if (c.kind === 'cdq') {
        ok = result.dc110.cdqRunning; bad = !ok;
      } else if (c.kind === 'dy1') {
        ok = result.plc.alive && result.dc12.alive; bad = !ok;
      } else if (c.kind === 'dy2') {
        ok = result.dc48.dy2OutOk; bad = !ok;
      } else if (c.kind === 'dy3') {
        ok = result.dc48.dy3OutOk; bad = !ok;
      } else if (c.kind === 'plc1' || c.kind === 'plc2') {
        ok = result.plc.alive; bad = !ok;
        badgeTxt = ok ? 'RUN' : 'OFF';
      }
      var bc = bad ? '#ef4444' : (ok ? '#22c55e' : '#64748b');
      var bf = bad ? 'rgba(239,68,68,0.14)' : 'none';
      var inner = '<rect x="' + c.x + '" y="' + c.y + '" width="' + c.w + '" height="' + c.h + '" rx="2.5" fill="' + bf + '" stroke="' + bc + '" stroke-width="' + (bad ? '1.15' : '0.85') + '" opacity="' + (bad ? '0.92' : '0.78') + '"/>';
      if (badgeTxt) {
        // 置于器件框外侧顶部，绝不遮挡内部端子编号 (如 PLC2 的 1003/COM8)
        var bx = c.x + c.w - 19;
        var by = c.y - 9.5;
        inner += '<rect x="' + bx + '" y="' + by + '" width="19" height="8" rx="1.8" fill="' + (bad ? '#7f1d1d' : '#064e3b') + '" stroke="' + bc + '" stroke-width="0.6"/>'
          + '<text x="' + (bx + 9.5) + '" y="' + (by + 5.8) + '" text-anchor="middle" fill="#f8fafc" font-size="5.0" font-weight="700" font-family="monospace">' + esc(badgeTxt) + '</text>';
      }
      if (c.wireId) {
        s += '<g class="wire-group" data-wire-id="' + esc(c.wireId) + '"><title>' + esc(c.id + ' — 点击设定故障') + '</title>' + inner + '</g>';
      } else {
        s += inner;
      }
    });

    // 3. 可点击断路器/熔断器热区 (零遮挡透明细框 + 角标状态LED，不画重复白字!)
    cad.BREAKERS.forEach(function (bk) {
      if (bk.regions.indexOf(viewId) === -1) return;
      var def = data.BREAKERS[bk.id];
      var on = state.breakers[bk.id] && state.breakers[bk.id].closed && !(result.effectiveBreakers[bk.id]);
      var trip = !!(result.effectiveBreakers[bk.id]);
      var col = trip ? '#ef4444' : (on ? '#22c55e' : '#94a3b8');
      var w = bk.w || 13;
      var h = bk.h || 7;
      var hw = w / 2;
      var hh = h / 2;
      var fillCol = trip ? 'rgba(239,68,68,0.24)' : (on ? 'transparent' : 'rgba(148,163,184,0.16)');
      var dashAttr = (!on && !trip) ? ' stroke-dasharray="2 1.2"' : '';
      s += '<g class="cad-breaker-node" data-breaker-id="' + esc(bk.id) + '" transform="translate(' + bk.x + ',' + bk.y + ')">'
        + '<title>' + esc(bk.id + ' ' + (def ? def.name + ' (' + def.rating + ')' : '') + ' [' + (trip ? '跳闸' : (on ? '合闸' : '分闸')) + '] — 点击合分/复位') + '</title>'
        + '<rect x="' + (-hw) + '" y="' + (-hh) + '" width="' + w + '" height="' + h + '" rx="1.4" fill="' + fillCol + '" stroke="' + col + '" stroke-width="0.85"' + dashAttr + '/>'
        + '<circle cx="' + (hw - 1.0) + '" cy="' + (-hh + 1.0) + '" r="1.25" fill="' + col + '"/>'
        + (trip ? '<text x="0" y="2.0" text-anchor="middle" fill="#fecaca" font-size="5.2" font-weight="700">!</text>' : '')
        + '</g>';
    });

    // 4. 可点击万用表蓝点测点 (紧凑尺寸，不遮挡线号)
    cad.PROBES.forEach(function (pr) {
      if (pr.regions.indexOf(viewId) === -1) return;
      var isA = state._probes && state._probes.a === pr.id;
      var isB = state._probes && state._probes.b === pr.id;
      var fill = isA ? '#ef4444' : (isB ? '#f8fafc' : '#0f172a');
      var stroke = isA ? '#fca5a5' : (isB ? '#64748b' : '#38bdf8');
      s += '<g class="probe-node cad-probe-node" data-probe-id="' + esc(pr.id) + '" transform="translate(' + pr.x + ',' + pr.y + ')">'
        + '<title>' + esc('测点 ' + pr.id + ' — 点击放置万用表表笔') + '</title>'
        + '<circle r="' + (isA || isB ? 4.2 : 2.6) + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="1.05"/>'
        + '</g>';
    });

    // 5. 直接点击旋转开关档位列 (SA1 / SA2 / SA3 / SA4) 及精确触点黑点渲染
    if (cad.ROTARY_SWITCHES) {
      cad.ROTARY_SWITCHES.forEach(function (sw) {
        if (sw.regions && sw.regions.indexOf(viewId) === -1) return;
        var curPos = sigs[sw.sigKey];
        var actKey = (sw.actionId || sw.id).toLowerCase();
        sw.positions.forEach(function (pos) {
          var isAct = curPos === pos.val;
          var rx = pos.x - pos.w / 2;
          var ry = pos.y0;
          var rh = pos.y1 - pos.y0;
          var dotSvg = '';
          if (pos.dots && pos.dots.length) {
            var dr = sw.id.indexOf('_TABLE') > -1 ? 1.55 : 1.05;
            var dotFill = isAct ? '#38bdf8' : (light ? '#0f172a' : '#e2e8f0');
            var dotStroke = isAct ? '#ffffff' : (light ? '#0f172a' : '#0f172a');
            pos.dots.forEach(function (pt) {
              dotSvg += '<circle cx="' + pt[0] + '" cy="' + pt[1] + '" r="' + dr + '" fill="' + dotFill + '" stroke="' + dotStroke + '" stroke-width="0.45"/>';
            });
          }
          s += '<g class="cad-ctrl-node" data-ctrl-action="' + esc(actKey + ':' + pos.val) + '">'
            + '<title>' + esc('点击切换 ' + (sw.actionId ? sw.actionId.toUpperCase() : sw.id) + ' → ' + pos.label + (isAct ? ' (当前档位)' : '')) + '</title>'
            + '<rect x="' + rx + '" y="' + ry + '" width="' + pos.w + '" height="' + rh + '" rx="1.2" fill="' + (isAct ? 'rgba(56,189,248,0.20)' : 'transparent') + '" stroke="' + (isAct ? '#38bdf8' : 'transparent') + '" stroke-width="0.9"/>'
            + dotSvg
            + (isAct ? '<circle cx="' + pos.x + '" cy="' + (ry + 2.5) + '" r="1.5" fill="#38bdf8"/>' : '')
            + '</g>';
        });
      });
    }

    // 6. 自动制冷 / 自动制暖工况实时温度游标 (随室温与设定温度动态滑动!)
    if (viewId === 'overview' || viewId === 'dc110_ctrl' || viewId === 'dc24') {
      var dt = state.controls.indoorTemp - state.controls.setTemp;
      var hLabel = (result.plc && result.plc.hvacLabel) || '';
      var isHeating = state.controls.sa2 === 'test_heat' || (state.controls.sa2 === 'auto' && dt <= -1.5);
      // 自动制冷工况图表 (x: 735..804, ΔT -4.5℃..+3.5℃)
      var coolT = Math.max(-4.5, Math.min(3.5, dt));
      var coolX = 735.5 + ((coolT + 4.5) / 8.0) * 68.5;
      var coolOp = isHeating ? '0.32' : '0.96';
      s += '<g pointer-events="none" opacity="' + coolOp + '">'
        + '<line x1="' + coolX.toFixed(1) + '" y1="234" x2="' + coolX.toFixed(1) + '" y2="318" stroke="#38bdf8" stroke-width="1.35" stroke-dasharray="3 1.5"/>'
        + '<circle cx="' + coolX.toFixed(1) + '" cy="236" r="2.2" fill="#38bdf8"/>'
        + (!isHeating ? '<rect x="' + (coolX - 24).toFixed(1) + '" y="224" width="48" height="9" rx="2" fill="rgba(12,74,110,0.92)" stroke="#38bdf8" stroke-width="0.6"/><text x="' + coolX.toFixed(1) + '" y="230.4" text-anchor="middle" fill="#e0f2fe" font-size="4.9" font-weight="700" font-family="monospace">ΔT=' + (dt >= 0 ? '+' : '') + dt.toFixed(1) + '℃</text>' : '')
        + '</g>';
      // 自动制暖工况图表 (x: 739..802, ΔT +6.0℃..-2.0℃)
      var heatT = Math.max(-2.0, Math.min(6.0, dt));
      var heatX = 739.0 + ((6.0 - heatT) / 8.0) * 63.0;
      var heatOp = isHeating ? '0.96' : '0.30';
      s += '<g pointer-events="none" opacity="' + heatOp + '">'
        + '<line x1="' + heatX.toFixed(1) + '" y1="352" x2="' + heatX.toFixed(1) + '" y2="422" stroke="#fb923c" stroke-width="1.35" stroke-dasharray="3 1.5"/>'
        + '<circle cx="' + heatX.toFixed(1) + '" cy="354" r="2.2" fill="#fb923c"/>'
        + (isHeating ? '<rect x="' + (heatX - 24).toFixed(1) + '" y="342" width="48" height="9" rx="2" fill="rgba(124,45,18,0.92)" stroke="#fb923c" stroke-width="0.6"/><text x="' + heatX.toFixed(1) + '" y="348.4" text-anchor="middle" fill="#ffedd5" font-size="4.9" font-weight="700" font-family="monospace">ΔT=' + (dt >= 0 ? '+' : '') + dt.toFixed(1) + '℃</text>' : '')
        + '</g>';
    }

    // 7. AC220V 零线偏移实测浮牌 (位于 1C 空白处)
    if (viewId === 'ac_neutral' && !_blindMode) {
      var an = result.acNeutral;
      var nc = an.status === 'open' ? '#ef4444' : (an.status === 'high_r' ? '#f59e0b' : '#38bdf8');
      s += '<g transform="translate(262,276)">'
        + '<rect width="74" height="32" rx="3" fill="rgba(15,23,42,0.92)" stroke="' + nc + '" stroke-width="1"/>'
        + '<text x="37" y="11" text-anchor="middle" fill="' + nc + '" font-size="6.2" font-weight="700" font-family="monospace">VN=' + an.vNMag.toFixed(1) + 'V</text>'
        + '<text x="37" y="20" text-anchor="middle" fill="#e2e8f0" font-size="5.2" font-family="monospace">U' + an.vU.toFixed(0) + ' V' + an.vV.toFixed(0) + ' W' + an.vW.toFixed(0) + '</text>'
        + '<text x="37" y="28" text-anchor="middle" fill="#94a3b8" font-size="5" font-family="monospace">IN=' + an.iN.toFixed(1) + 'A</text>'
        + '</g>';
    }

    return { vb: reg.vb, svg: s };
  }

  function renderView(viewId, state, result, options) {
    _blindMode = !!(options && options.blindMode);
    var useCad = !(options && options.cadMode === false);
    var res = null;
    if (useCad && viewId !== 'hvac_cycle' && viewId !== 'hvac_cycle2') {
      res = renderCadView(viewId, state, result, options);
    }
    if (!res) {
      switch (viewId) {
        case 'dc600': res = renderDc600(state, result); break;
        case 'ac380':
        case 'hvac_plc': res = renderAc380(state, result); break;
        case 'ac_neutral': res = renderAcNeutral(state, result); break;
        case 'dc110_ctrl': res = renderDc110Ctrl(state, result); break;
        case 'dc110_load': res = renderDc110Load(state, result); break;
        case 'dc48': res = renderDc48(state, result); break;
        case 'dc24': res = renderDc24(state, result); break;
        case 'dc12': res = renderDc12(state, result); break;
        case 'hvac_cycle': res = renderHvacCycle(state, result); break;
        case 'hvac_cycle2': res = renderHvacCycle2(state, result); break;
        default: res = renderOverview(state, result); break;
      }
    }
    _blindMode = false;
    return res;
  }

  /**
   * 右栏实时三相电压矢量与中性点漂移图 (SVG)
   */
  function renderPhasorSVG(an) {
    var cx = 138, cy = 112;
    var scale = 0.255;
    var r220 = 220 * scale;
    var r253 = 253 * scale;
    var r280 = 280 * scale;

    function px(pt) { return cx + pt.re * scale; }
    function py(pt) { return cy - pt.im * scale; }

    var ux = px(an.eU), uy = py(an.eU);
    var vx = px(an.eV), vy = py(an.eV);
    var wx = px(an.eW), wy = py(an.eW);
    var nx = px(an.vN), ny = py(an.vN);

    var nOff = an.vNMag > 25;
    var s = '<svg width="276" height="224" viewBox="0 0 276 224" xmlns="http://www.w3.org/2000/svg">';
    s += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r280.toFixed(1) + '" fill="rgba(239,68,68,0.06)" stroke="#ef4444" stroke-dasharray="3 3" stroke-width="1"/>';
    s += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r253.toFixed(1) + '" fill="none" stroke="#f59e0b" stroke-dasharray="2 3" stroke-width="0.9"/>';
    s += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r220.toFixed(1) + '" fill="none" stroke="#334155" stroke-width="1"/>';
    s += '<text x="10" y="16" fill="#f87171" font-size="9" font-family="monospace">虚线外圈: 280V 烧毁警戒线</text>';

    if (an.sourceOk) {
      s += '<polygon points="' + ux + ',' + uy + ' ' + vx + ',' + vy + ' ' + wx + ',' + wy + '" fill="none" stroke="#475569" stroke-width="1"/>';
      var drawArrow = function (x2, y2, col, lbl, val, dx, dy, anc) {
        var isOver = val > 253;
        return '<line x1="' + nx + '" y1="' + ny + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + (isOver ? '#ff4d4f' : col) + '" stroke-width="' + (isOver ? 2.8 : 2.1) + '"/>'
          + '<circle cx="' + x2 + '" cy="' + y2 + '" r="3.5" fill="' + col + '"/>'
          + '<text class="probe-label" x="' + (x2 + dx) + '" y="' + (y2 + dy) + '" text-anchor="' + anc + '" style="fill:' + (isOver ? '#fca5a5' : col) + ';font-size:10px;">' + lbl + ' ' + val.toFixed(0) + 'V</text>';
      };
      s += drawArrow(ux, uy, '#facc15', 'U', an.vU, 7, 3, 'start');
      s += drawArrow(vx, vy, '#22c55e', 'V', an.vV, -6, 15, 'end');
      s += drawArrow(wx, wy, '#f87171', 'W', an.vW, -6, -8, 'end');
    }

    s += '<path d="M' + (cx - 4) + ',' + cy + ' L' + (cx + 4) + ',' + cy + ' M' + cx + ',' + (cy - 4) + ' L' + cx + ',' + (cy + 4) + '" stroke="#94a3b8" stroke-width="1.2"/>';
    if (nOff) {
      s += '<line x1="' + cx + '" y1="' + cy + '" x2="' + nx + '" y2="' + ny + '" stroke="#38bdf8" stroke-dasharray="3 2" stroke-width="1.6"/>';
    }
    s += '<circle cx="' + nx + '" cy="' + ny + '" r="4.5" fill="' + (nOff ? '#ef4444' : '#38bdf8') + '" stroke="#fff" stroke-width="1.2"/>';
    s += '<text class="probe-label" x="' + (nx + 6) + '" y="' + (ny - 6) + '" style="fill:' + (nOff ? '#fca5a5' : '#7dd3fc') + ';font-size:9.5px;">' + (nOff ? "N'(" + an.vNMag.toFixed(0) + "V)" : 'N') + '</text>';
    s += '</svg>';
    return s;
  }

  TKDG.renderer = {
    renderView: renderView,
    renderPhasorSVG: renderPhasorSVG
  };
})(typeof window !== 'undefined' ? window : globalThis);
