/**
 * TKDG-1T2-29(硬座) 铁路客车电气综合控制柜 — 原理图元器件、导线与预设故障数据
 * 依据原图纸: YZ25G 351415 / KDQZHG-0010-0002-0030 (中车成都 / 四川凯斯电气, 2021.02.26)
 * 离线兼容: 使用 window.TKDG 命名空间 + CommonJS 导出 (供 Node.js 单元测试)
 */
(function (root) {
  'use strict';

  var TKDG = (root.TKDG = root.TKDG || {});

  /**
   * 导线类型说明:
   * - neutral:    交流零线 (N3, N7, N31, N32, N210, N212)
   * - negative:   直流负极/控制公共负线 (-601, -602, -600, -110, -111, -112, -24V, AGND等)
   * - live_dc:    直流正极/控制电源正线
   * - phase_u/v/w: 交流三相火线
   * - signal:     信号/反馈/通信/指示灯驱动线
   * - interlock:  互锁/请求/允许/启动命令线
   * - sensor:     传感器与采集测量线
   */
  var WIRE_CATEGORIES = {
    neutral: { label: '交流零线 (N)', color: '#38bdf8', desc: 'AC380V/220V中性线与回流线' },
    negative: { label: '直流负线 (-)', color: '#60a5fa', desc: 'DC600V/DC110V/DC24V公共回流负线' },
    live_dc: { label: '直流正线 (+)', color: '#ef4444', desc: 'DC600V/DC110V/DC24V供电正线' },
    phase_u: { label: '交流U相 (黄)', color: '#facc15', desc: 'AC380V/220V U相' },
    phase_v: { label: '交流V相 (绿)', color: '#22c55e', desc: 'AC380V/220V V相' },
    phase_w: { label: '交流W相 (红)', color: '#f87171', desc: 'AC380V/220V W相' },
    interlock: { label: '控制与互锁', color: '#fb923c', desc: '接触器驱动、互锁、供电请求/允许' },
    signal: { label: '信号与指示', color: '#c084fc', desc: '状态反馈、报警灯、保护信号' },
    sensor: { label: '传感器与采集', color: '#2dd4bf', desc: 'PT100温度、电流/电压霍尔、压力开关' },
    breaker_fault: { label: '空开内部故障', color: '#f472b6', desc: '空开假合闸、单极触头烧蚀、氧化高阻、误脱扣' },
    contactor_fault: { label: '接触器触点/保险', color: '#fb7185', desc: '主触点粘连/烧蚀、常闭互锁断开、线圈断路、辅助反馈、1A测量保险' },
    sensor_fault: { label: '传感器/调理模块', color: '#2dd4bf', desc: 'JK电压/电流/漏电霍尔传感器及TLMK调理模块本体或接线虚接/断线/短路' },
    hvac_mech: { label: '空调制冷/机械', color: '#34d399', desc: '冷媒泄漏、冷凝器脏堵、毛细管冰堵、HP/LP压力开关、超温保护FT' }
  };

  /**
   * 完整可故障注入导线清单 (74条，精确对应原图纸线号与图幅区域)
   */
  var WIRES = [
    // ==================== 1. DC600V 主供电与绝缘 (1A-3B) ====================
    { id: '+601', label: '+601', name: 'I路DC600V进线正极', type: 'live_dc', system: 'dc600', zone: '1A', from: 'DLC1(+)', to: 'Q1(1)', upstream: null, desc: 'I路车端连接器DLC1正极输入至主断路器Q1' },
    { id: '-601', label: '-601', name: 'I路DC600V进线负极', type: 'negative', system: 'dc600', zone: '1A', from: 'DLC1(-)', to: 'Q1(3)', upstream: null, desc: 'I路车端连接器DLC1负极回流至Q1，断线则I路主回路无法形成闭合' },
    { id: '+602', label: '+602', name: 'II路DC600V进线正极', type: 'live_dc', system: 'dc600', zone: '1A', from: 'DLC2(+)', to: 'Q2(1)', upstream: null, desc: 'II路车端连接器DLC2正极输入至主断路器Q2' },
    { id: '-602', label: '-602', name: 'II路DC600V进线负极', type: 'negative', system: 'dc600', zone: '1A', from: 'DLC2(-)', to: 'Q2(3)', upstream: null, desc: 'II路车端连接器DLC2负极回流至Q2' },
    { id: '+611', label: '+611', name: 'Q1出线I路正极', type: 'live_dc', system: 'dc600', zone: '2A', from: 'Q1(2)', to: 'KM1(+1)', upstream: 'Q1', desc: 'Q1闭合后送至KM1主触头' },
    { id: '-611', label: '-611', name: 'Q1出线I路负极', type: 'negative', system: 'dc600', zone: '2A', from: 'Q1(4)', to: 'KM1(-3)', upstream: 'Q1', desc: 'I路负极经Q1送至KM1负极触头' },
    { id: '+621', label: '+621', name: 'Q2出线II路正极', type: 'live_dc', system: 'dc600', zone: '2A', from: 'Q2(2)', to: 'KM2(+1)', upstream: 'Q2', desc: 'Q2闭合后送至KM2主触头' },
    { id: '-621', label: '-621', name: 'Q2出线II路负极', type: 'negative', system: 'dc600', zone: '2A', from: 'Q2(4)', to: 'KM2(-3)', upstream: 'Q2', desc: 'II路负极经Q2送至KM2负极触头' },
    { id: '+600', label: '+600', name: 'DC600V母线正极', type: 'live_dc', system: 'dc600', zone: '3A', from: 'KM1/KM2', to: 'NBQ/电热母线', upstream: 'Q1', desc: 'I/II路选通后的车下电源及逆变器/电热DC600V正极总母线' },
    { id: '-600', label: '-600', name: 'DC600V母线负极', type: 'negative', system: 'dc600', zone: '3A', from: 'KM1/KM2', to: 'NBQ/电热负母线', upstream: 'Q1', desc: 'DC600V主母线公共负极，甩断将导致逆变器NBQ1/NBQ2与客室电热全部失电' },
    { id: '+631', label: '+631', name: '车下电源箱输入正(Q3前)', type: 'live_dc', system: 'dc600', zone: '2B', from: '+600', to: 'Q3(1)', upstream: 'Q3', desc: 'DC600V经Q3送往车下电源变换箱(NBQ1/NBQ2/CDQ)的进线正极' },
    { id: '-631', label: '-631', name: '车下电源箱输入负(Q3前)', type: 'negative', system: 'dc600', zone: '2B', from: '-600', to: 'Q3(3)', upstream: 'Q3', desc: 'DC600V送往车下电源变换箱(NBQ1/NBQ2/CDQ)的进线负极' },
    { id: '+603', label: '+603', name: 'Q3出线车下电源箱正极', type: 'live_dc', system: 'dc600', zone: '2B', from: 'Q3(2)', to: 'NBQ1/NBQ2/CDQ(+)', upstream: 'Q3', desc: 'Q3闭合后经+603送往逆变器NBQ1/NBQ2及充电机CDQ的正极母线' },
    { id: '-603', label: '-603', name: 'Q3出线车下电源箱负极', type: 'negative', system: 'dc600', zone: '2B', from: 'Q3(4)', to: 'NBQ1/NBQ2/CDQ(-)', upstream: 'Q3', desc: 'Q3闭合后经-603送往逆变器NBQ1/NBQ2及充电机CDQ的负极回流' },
    { id: '+605', label: '+605', name: '客室电热I电源正', type: 'live_dc', system: 'dc600', zone: '2B', from: 'FU1(32A)', to: 'Q15(1)', upstream: 'FU1', desc: '客室电热I主电源正线' },
    { id: '+606', label: '+606', name: '客室电热II电源正', type: 'live_dc', system: 'dc600', zone: '2B', from: 'FU2(32A)', to: 'Q16(1)', upstream: 'FU2', desc: '客室电热II主电源正线' },
    { id: '+615', label: '+615', name: '客室电热I输出正', type: 'live_dc', system: 'dc600', zone: '2C', from: 'KM8(2)', to: 'DR15(+)', upstream: 'Q15', desc: '去客室电热DR15正线' },
    { id: '-615', label: '-615', name: '客室电热I输出负', type: 'negative', system: 'dc600', zone: '2C', from: 'DR15(-)', to: 'KM8(3+)', upstream: 'Q15', desc: '客室电热DR15回流负线' },
    { id: '+616', label: '+616', name: '客室电热II输出正', type: 'live_dc', system: 'dc600', zone: '3C', from: 'KM9(2)', to: 'DR16(+)', upstream: 'Q16', desc: '去客室电热DR16正线' },
    { id: '-616', label: '-616', name: '客室电热II输出负', type: 'negative', system: 'dc600', zone: '3C', from: 'DR16(-)', to: 'KM9(3+)', upstream: 'Q16', desc: '客室电热DR16回流负线' },
    { id: 'DR15_OPEN', label: 'DR15加热片', name: '客室电热I加热片烧坏/Tf150℃熔断', type: 'contactor_fault', system: 'dc600', zone: '2C', from: 'KM8(+615)', to: 'DR15(-615)', upstream: null, desc: 'LT DC600V 300×200/225W 加热片烧断或角部 Tf 150℃ (RH-R DC600V 1A) 热熔断器动作，客室电热I断路不发热、支路电流归零。' },
    { id: 'DR15_INSUL', label: 'DR15绝缘', name: '客室电热I加热片绝缘不良(DC600V漏电)', type: 'contactor_fault', system: 'dc600', zone: '2C', from: 'DR15加热片', to: 'PE车体地', upstream: null, desc: 'DR15 客室电热I加热片受潮/击穿致对车体绝缘下降(<0.05MΩ)，制暖投入(KM8闭合)时 JK8/JYJC 检测到 >100mA 漏流并点亮 HL5 红灯；断开 Q15 后 HL5 熄灭即可定位该支路！' },
    { id: 'DR16_OPEN', label: 'DR16加热片', name: '客室电热II加热片烧坏/Tf150℃熔断', type: 'contactor_fault', system: 'dc600', zone: '3C', from: 'KM9(+616)', to: 'DR16(-616)', upstream: null, desc: 'LT DC600V 300×200/225W 加热片烧断或角部 Tf 150℃ (RH-R DC600V 1A) 热熔断器动作，客室电热II断路不发热、支路电流归零。' },
    { id: 'DR16_INSUL', label: 'DR16绝缘', name: '客室电热II加热片绝缘不良(DC600V漏电)', type: 'contactor_fault', system: 'dc600', zone: '3C', from: 'DR16加热片', to: 'PE车体地', upstream: null, desc: 'DR16 客室电热II加热片受潮/击穿致对车体绝缘下降(<0.05MΩ)，制暖投入(KM9闭合)时 JK8/JYJC 检测到 >100mA 漏流并点亮 HL5 红灯；断开 Q16 后 HL5 熄灭即可定位该支路！' },
    { id: '+118', label: '+118', name: '绝缘测试穿心线(6匝)', type: 'sensor', system: 'dc600', zone: '3A', from: 'SB1', to: 'JK8→R1→-111', upstream: 'Q19', desc: '穿心JK8绕6匝用于绝缘检测装置自检' },

    // ==================== 2. 逆变器输出与 AC380V/220V 零线网 (1B-4D) ====================
    { id: 'U1', label: 'U1', name: '逆变器1 U相输出', type: 'phase_u', system: 'ac_main', zone: '2B', from: 'NBQ1(U)', to: 'Q11(1)', upstream: 'Q11', desc: 'NBQ1逆变输出AC380V U相，供空调机组1' },
    { id: 'V1', label: 'V1', name: '逆变器1 V相输出', type: 'phase_v', system: 'ac_main', zone: '2B', from: 'NBQ1(V)', to: 'Q11(3)', upstream: 'Q11', desc: 'NBQ1逆变输出AC380V V相，供空调机组1' },
    { id: 'W1', label: 'W1', name: '逆变器1 W相输出', type: 'phase_w', system: 'ac_main', zone: '2B', from: 'NBQ1(W)', to: 'Q11(5)', upstream: 'Q11', desc: 'NBQ1逆变输出AC380V W相，供空调机组1' },
    { id: 'U2', label: 'U2', name: '逆变器2 U相输出', type: 'phase_u', system: 'ac_main', zone: '2B', from: 'NBQ2(U)', to: 'Q21/隔离变/Q6', upstream: 'Q21', desc: 'NBQ2逆变输出U相，供空调机组2、隔离变压器及电开水炉' },
    { id: 'V2', label: 'V2', name: '逆变器2 V相输出', type: 'phase_v', system: 'ac_main', zone: '2B', from: 'NBQ2(V)', to: 'Q21/隔离变/Q6', upstream: 'Q21', desc: 'NBQ2逆变输出V相' },
    { id: 'W2', label: 'W2', name: '逆变器2 W相输出', type: 'phase_w', system: 'ac_main', zone: '2B', from: 'NBQ2(W)', to: 'Q21/隔离变/Q6', upstream: 'Q21', desc: 'NBQ2逆变输出W相' },

    // 隔离变压器二次侧三相四线母线 (核心零线演示网)
    { id: 'U3', label: 'U3', name: '隔离变输出U相母线', type: 'phase_u', system: 'ac_neutral', zone: '2C', from: '隔离变(U3)', to: 'Q5/Q17/Q22', upstream: null, desc: '三相四线AC380V/220V U相母线，给排风机PFJ与伴热1/2供电' },
    { id: 'V3', label: 'V3', name: '隔离变输出V相母线', type: 'phase_v', system: 'ac_neutral', zone: '2C', from: '隔离变(V3)', to: 'Q17/Q22', upstream: null, desc: '三相四线AC380V/220V V相母线' },
    { id: 'W3', label: 'W3', name: '隔离变输出W相母线', type: 'phase_w', system: 'ac_neutral', zone: '2C', from: '隔离变(W3)', to: 'Q17/Q22', upstream: null, desc: '三相四线AC380V/220V W相母线' },
    { id: 'N3', label: 'N3', name: '交流总零线 (中性点N3)', type: 'neutral', system: 'ac_neutral', zone: '2C', from: '隔离变中性点', to: 'Q5/Q17/Q22总零线排', upstream: null, desc: '核心零线！断开(甩总零线)后中性点电位漂移，轻载相飙升至>280V甚至接近380V烧毁单相设备，重载相欠压暗淡' },

    // 单相与三相四线支路
    { id: 'U7', label: 'U7', name: '排风机PFJ火线', type: 'phase_u', system: 'ac_neutral', zone: '2D', from: 'Q5(2)', to: 'PFJ排风机', upstream: 'Q5', desc: 'AC220V排风机火线(取自U3相)' },
    { id: 'N7', label: 'N7', name: '排风机PFJ支路零线', type: 'neutral', system: 'ac_neutral', zone: '2D', from: 'Q5(4)/N3', to: 'PFJ排风机(N)', upstream: 'Q5', desc: '单路分支零线！甩断后仅排风机停机，且PFJ零线端通过绕组带220V危险电压' },
    { id: 'U31', label: 'U31', name: '集便伴热1 U相', type: 'phase_u', system: 'ac_neutral', zone: '2D', from: 'Q17(2)', to: '集便伴热1(U)', upstream: 'Q17', desc: '集便器伴热1 U相加热电源' },
    { id: 'V31', label: 'V31', name: '集便伴热1 V相', type: 'phase_v', system: 'ac_neutral', zone: '2D', from: 'Q17(4)', to: '集便伴热1(V)', upstream: 'Q17', desc: '集便器伴热1 V相加热电源' },
    { id: 'W31', label: 'W31', name: '集便伴热1 W相', type: 'phase_w', system: 'ac_neutral', zone: '2D', from: 'Q17(6)', to: '集便伴热1(W)', upstream: 'Q17', desc: '集便器伴热1 W相加热电源' },
    { id: 'N31', label: 'N31', name: '集便伴热1 零线', type: 'neutral', system: 'ac_neutral', zone: '2D', from: 'Q17(8)/N3', to: '集便伴热1(N)', upstream: 'Q17', desc: '集便器伴热1控制/伴热带零线，若断开且三相不平衡则该支路形成漂移中性点' },
    { id: 'U32', label: 'U32', name: '集便伴热2 U相', type: 'phase_u', system: 'ac_neutral', zone: '2D', from: 'Q22(2)', to: '集便伴热2(U)', upstream: 'Q22', desc: '集便器伴热2 U相加热电源' },
    { id: 'V32', label: 'V32', name: '集便伴热2 V相', type: 'phase_v', system: 'ac_neutral', zone: '2D', from: 'Q22(4)', to: '集便伴热2(V)', upstream: 'Q22', desc: '集便器伴热2 V相加热电源' },
    { id: 'W32', label: 'W32', name: '集便伴热2 W相', type: 'phase_w', system: 'ac_neutral', zone: '2D', from: 'Q22(6)', to: '集便伴热2(W)', upstream: 'Q22', desc: '集便器伴热2 W相加热电源' },
    { id: 'N32', label: 'N32', name: '集便伴热2 零线', type: 'neutral', system: 'ac_neutral', zone: '2D', from: 'Q22(8)/N3', to: '集便伴热2(N)', upstream: 'Q22', desc: '集便器伴热2零线' },
    { id: 'U34', label: 'U34', name: '电开水炉 U相', type: 'phase_u', system: 'ac_neutral', zone: '2D', from: 'Q6(2)', to: '电开水炉(U)', upstream: 'Q6', desc: '电开水炉三相AC380V U相' },
    { id: 'V34', label: 'V34', name: '电开水炉 V相', type: 'phase_v', system: 'ac_neutral', zone: '2D', from: 'Q6(4)', to: '电开水炉(V)', upstream: 'Q6', desc: '电开水炉三相AC380V V相' },
    { id: 'W34', label: 'W34', name: '电开水炉 W相', type: 'phase_w', system: 'ac_neutral', zone: '2D', from: 'Q6(6)', to: '电开水炉(W)', upstream: 'Q6', desc: '电开水炉三相AC380V W相' },
    { id: 'U210', label: 'U210', name: '单相逆变输出火线', type: 'phase_u', system: 'ac_neutral', zone: '2D', from: '单相逆变器(L)', to: 'Q8(1)', upstream: 'Q8', desc: '单相AC220V逆变器火线输出' },
    { id: 'N210', label: 'N210', name: '单相逆变输出零线', type: 'neutral', system: 'ac_neutral', zone: '2D', from: '单相逆变器(N)', to: 'Q8(3)', upstream: 'Q8', desc: '单相逆变器零线输出，断开导致交流插座失电且N212悬空带电' },
    { id: 'U212', label: 'U212', name: '交流插座火线', type: 'phase_u', system: 'ac_neutral', zone: '2D', from: 'Q8(2)', to: 'CZ交流插座(L)', upstream: 'Q8', desc: '去客室交流插座CZ的AC220V火线，短路将导致Q8跳闸' },
    { id: 'N212', label: 'N212', name: '交流插座零线', type: 'neutral', system: 'ac_neutral', zone: '2D', from: 'Q8(4)', to: 'CZ交流插座(N)', upstream: 'Q8', desc: '去交流插座CZ的零线，甩断则插座负载停止工作且插孔N端对地220V' },

    // ==================== 3. 空调机组1/2 动力相线 (3B-5D) ====================
    { id: 'U11', label: 'U11', name: '通风机1(弱) U相', type: 'phase_u', system: 'hvac', zone: '4B', from: 'FR11', to: 'M11/M12', upstream: 'Q11', desc: '机组1弱风U相' },
    { id: 'U14', label: 'U14', name: '冷凝风机14 U相', type: 'phase_u', system: 'hvac', zone: '4B', from: 'FR14', to: 'M14', upstream: 'Q11', desc: '机组1冷凝风机U相' },
    { id: 'U16', label: 'U16', name: '压缩机1-1 U相', type: 'phase_u', system: 'hvac', zone: '4B', from: 'FA16', to: 'M16(U)', upstream: 'Q11', desc: '压缩机1-1 U相，甩断造成缺相运行，电流升至~1.73倍并触发FA16过载跳闸' },
    { id: 'V16', label: 'V16', name: '压缩机1-1 V相', type: 'phase_v', system: 'hvac', zone: '4B', from: 'FA16', to: 'M16(V)', upstream: 'Q11', desc: '压缩机1-1 V相' },
    { id: 'W16', label: 'W16', name: '压缩机1-1 W相', type: 'phase_w', system: 'hvac', zone: '4B', from: 'FA16', to: 'M16(W)', upstream: 'Q11', desc: '压缩机1-1 W相' },
    { id: 'U17', label: 'U17', name: '压缩机1-2 U相', type: 'phase_u', system: 'hvac', zone: '4B', from: 'FA17', to: 'M17(U)', upstream: 'Q11', desc: '压缩机1-2 U相' },
    { id: 'U26', label: 'U26', name: '压缩机2-1 U相', type: 'phase_u', system: 'hvac', zone: '4C', from: 'FA26', to: 'M26(U)', upstream: 'Q21', desc: '压缩机2-1 U相' },
    { id: 'U27', label: 'U27', name: '压缩机2-2 U相', type: 'phase_u', system: 'hvac', zone: '4C', from: 'FA27', to: 'M27(U)', upstream: 'Q21', desc: '压缩机2-2 U相' },
    { id: 'U18', label: 'U18', name: '预热器1-1 U相', type: 'phase_u', system: 'hvac', zone: '3B', from: 'KM18', to: 'DR11(U)', upstream: 'Q13', desc: '预热器1-1 U相' },
    { id: 'U19', label: 'U19', name: '预热器1-2 U相', type: 'phase_u', system: 'hvac', zone: '3B', from: 'KM19', to: 'DR12(U)', upstream: 'Q14', desc: '预热器1-2 U相' },
    { id: 'U28', label: 'U28', name: '预热器2-1 U相', type: 'phase_u', system: 'hvac', zone: '3C', from: 'KM28', to: 'DR21(U)', upstream: 'Q23', desc: '预热器2-1 U相' },
    { id: 'U29', label: 'U29', name: '预热器2-2 U相', type: 'phase_u', system: 'hvac', zone: '3C', from: 'KM29', to: 'DR22(U)', upstream: 'Q24', desc: '预热器2-2 U相' },
    { id: 'U12', label: 'U12', name: '通风机1(强) U相', type: 'phase_u', system: 'hvac', zone: '3B', from: 'FR12', to: 'M12(U)', upstream: 'Q11', desc: '机组1强风U相，制冷时冷凝风机与强风KM12联锁' },

    // ==================== 4. DC110V 控制母线、负线与互锁 (3A-5E) ====================
    { id: '+110', label: '+110', name: '蓄电池正母线', type: 'live_dc', system: 'dc110', zone: '1E', from: '蓄电池(L+)/CDQ', to: 'Q30/Q44/FU18', upstream: 'Q30', desc: 'DC110V蓄电池与充电机主正母线' },
    { id: '-110', label: '-110', name: '蓄电池负母线', type: 'negative', system: 'dc110', zone: '1E', from: '蓄电池(-110)/CDQ', to: 'Q20/总负排', upstream: 'Q20', desc: 'DC110V总负极回流母线，甩断则全车DC110V控制与应急供电中断' },
    { id: '+113', label: '+113', name: 'DC110V主控正线', type: 'live_dc', system: 'dc110', zone: '2E', from: 'Q44/KM4', to: 'Q19/Q18/FU15/FU24', upstream: 'Q44', desc: '经欠压保护和应急供电后的DC110V主控正线' },
    { id: '+111', label: '+111', name: '控制电源总正线', type: 'live_dc', system: 'dc110', zone: '2E', from: 'Q19(2)', to: 'Q4/FU16/SA1/HL', upstream: 'Q19', desc: '控制柜内部PLC电源、接触器线圈及指示灯公共正线' },
    { id: '-111', label: '-111', name: 'DC110V控制总负线', type: 'negative', system: 'dc110', zone: '2E', from: 'Q20(-110)', to: 'KM1/KM2/KM3/DY1/HL/Q4', upstream: 'Q20', desc: '核心控制负线！甩断后KM1/KM2/KM3全部失电释放，DC600V断电、指示灯全灭、DY1失电' },
    { id: '+112', label: '+112', name: '空调控制正线', type: 'live_dc', system: 'dc110', zone: '5A', from: 'Q4(2)', to: 'SA2/PLC输出/KA3/KA4', upstream: 'Q4', desc: '经空开Q4(3A)送出的空调控制回路DC110V正线' },
    { id: '-112', label: '-112', name: '空调控制总负线', type: 'negative', system: 'dc110', zone: '5A', from: 'Q4(4)/-111', to: 'KA3/KA4/KM11~KM29', upstream: 'Q4', desc: '空调接触器与试验继电器公共负线！甩断后空调全部停机，但主供电与照明不受影响' },
    { id: '+141', label: '+141', name: '供电请求正线', type: 'interlock', system: 'dc110', zone: '4A', from: 'Q18(2)', to: 'VD1/SB2→41', upstream: 'Q18', desc: '去列车干线41号供电请求线' },
    { id: '198A', label: '198A', name: '供电允许信号线', type: 'interlock', system: 'dc110', zone: '4A', from: '干线198/VD0', to: 'KM3线圈', upstream: null, desc: '机车/发电车送来的供电允许信号，甩断则KM3不吸合、供电允许丢失' },
    { id: '540', label: '540', name: 'SA1试验I路命令', type: 'interlock', system: 'dc110', zone: '4A', from: 'SA1(2)', to: 'KM2常闭/PLC', upstream: 'Q19', desc: 'I路供电请求/选择信号线' },
    { id: '541', label: '541', name: 'SA1试验II路命令', type: 'interlock', system: 'dc110', zone: '4A', from: 'SA1(8)', to: 'KM1常闭/PLC', upstream: 'Q19', desc: 'II路供电请求/选择信号线' },
    { id: '+191', label: '+191', name: 'KA10线圈正线', type: 'interlock', system: 'dc110', zone: '4A', from: 'KM2常闭', to: 'KA10(I路驱动)', upstream: 'Q19', desc: 'I路供电接触器KM1前置继电器KA10驱动线' },
    { id: '+192', label: '+192', name: 'KA20线圈正线', type: 'interlock', system: 'dc110', zone: '4A', from: 'KM1常闭', to: 'KA20(II路驱动)', upstream: 'Q19', desc: 'II路供电接触器KM2前置继电器KA20驱动线' },
    { id: '+111A', label: '+111A', name: 'SB3出线控制正', type: 'interlock', system: 'dc110', zone: '4A', from: 'SB3(NC)', to: 'SA1(1)/(7)', upstream: 'Q19', desc: '经急断按钮SB3后送往SA1供电选择开关与KA10/KA20常开触点' },
    { id: '+151', label: '+151', name: 'KA10→KM1线圈正', type: 'interlock', system: 'dc110', zone: '5B', from: 'KA10常开', to: 'KM1(A1)', upstream: 'Q19', desc: '原图两级驱动：KA10吸合后经+151送KM1主接触器线圈' },
    { id: '+152', label: '+152', name: 'KA20→KM2线圈正', type: 'interlock', system: 'dc110', zone: '5B', from: 'KA20常开', to: 'KM2(A1)', upstream: 'Q19', desc: '原图两级驱动：KA20吸合后经+152送KM2主接触器线圈' },
    { id: '524', label: '524', name: 'SB3紧急断电线', type: 'interlock', system: 'dc110', zone: '5B', from: 'SB3', to: 'PLC1-IN06(04)', upstream: 'Q19', desc: '紧急断电按钮反馈信号线' },

    // ==================== 5. PLC电源、传感器与直流负载 (1E-8E) ====================
    { id: '+114', label: '+114', name: 'DY1电源模块输入正', type: 'live_dc', system: 'plc', zone: '5B', from: 'FU16(5A)', to: 'DY1(DC110V+)', upstream: 'FU16', desc: '去PLC与传感器电源模块DY1的DC110V输入' },
    { id: '+24V', label: '+24V', name: 'PLC控制电源+24V', type: 'live_dc', system: 'plc', zone: '5B', from: 'DY1(+24V)', to: 'PLC1/PLC2/SA1/SA2', upstream: 'FU16', desc: 'DY1输出的+24V控制与PLC工作电源' },
    { id: '-24V', label: '-24V', name: 'PLC控制电源负线(-24V)', type: 'negative', system: 'plc', zone: '5B', from: 'DY1(-24V)', to: 'PLC1/PLC2/触摸屏', upstream: 'FU16', desc: 'PLC与触摸屏公共0V负线！甩断后PLC1/PLC2失电黑屏，自动空调失效，可切SA2手动应急' },
    { id: 'AGND', label: 'AGND', name: '模拟量测量地线', type: 'negative', system: 'dc12', zone: '7C', from: 'DY1(AGND)', to: 'JK1~JK14/PLC2', upstream: 'FU16', desc: '电流/电压霍尔传感器模拟量参考地' },
    { id: '+12V', label: '+12V', name: 'DY1传感器正电源+12V', type: 'live_dc', system: 'dc12', zone: '2E', from: 'DY1(+12V)', to: 'JK1~JK14/TLMK', upstream: 'FU16', desc: 'DY1输出的+12V霍尔传感器与TLMK调理模块工作电源，断开致电压/电流/绝缘采样异常' },
    { id: '-12V', label: '-12V', name: 'DY1传感器负电源-12V', type: 'negative', system: 'dc12', zone: '2E', from: 'DY1(-12V)', to: 'JK1~JK14/TLMK', upstream: 'FU16', desc: 'DY1输出的-12V霍尔传感器对称工作电源，断开致霍尔采样失真或归零' },
    { id: 'PT100_WA', label: 'WA/TE', name: 'PT100温度传感器线', type: 'sensor', system: 'plc', zone: '7A', from: 'ST(PT100)', to: 'PLC1(AI)', upstream: null, desc: '车内温度传感器ST接线，甩断导致测温异常，自动制冷/制暖逻辑失效' },
    { id: '200', label: '200', name: '绝缘故障报警线', type: 'signal', system: 'plc', zone: '3A', from: 'JYJC', to: 'HL5/VD2→547', upstream: null, desc: 'DC600V绝缘检测装置输出的接地故障报警信号' },
    { id: '+101', label: '+101', name: '半夜灯电源正线', type: 'live_dc', system: 'dc110', zone: '2E', from: 'KM5(2)', to: '半夜灯负载', upstream: 'Q9', desc: '半夜灯照明正极' },
    { id: '-101', label: '-101', name: '半夜灯电源负线', type: 'negative', system: 'dc110', zone: '2E', from: '半夜灯负载', to: '-110', upstream: 'Q9', desc: '半夜灯回流负线，甩断则半夜灯不亮' },
    { id: '+102', label: '+102', name: 'Q9→KM5半夜灯正', type: 'live_dc', system: 'dc110', zone: '2E', from: 'Q9(2)', to: 'KM5(1+)', upstream: 'Q9', desc: '半夜灯空开Q9出线至接触器KM5' },
    { id: '+104', label: '+104', name: 'Q10→KM6终夜灯正', type: 'live_dc', system: 'dc110', zone: '2E', from: 'Q10(2)', to: 'KM6(1+)', upstream: 'Q10', desc: '终夜灯空开Q10出线至接触器KM6' },
    { id: '+103', label: '+103', name: '终夜灯电源正线', type: 'live_dc', system: 'dc110', zone: '2E', from: 'KM6(2)', to: '终夜灯负载', upstream: 'Q10', desc: '终夜灯照明正极（原图独立于半夜灯+101）' },
    { id: '-103', label: '-103', name: '终夜灯电源负线', type: 'negative', system: 'dc110', zone: '2E', from: '终夜灯负载', to: '-110', upstream: 'Q10', desc: '终夜灯回流负线，甩断仅终夜灯不亮' },
    { id: '+142', label: '+142', name: 'Q30出线KM4前正', type: 'live_dc', system: 'dc110', zone: '2E', from: 'Q30(2)', to: 'KM4(1+)', upstream: 'Q30', desc: '蓄电池经Q30输出+142至欠压保护接触器KM4' },
    { id: '+121', label: '+121', name: 'KM4后负载总正母线', type: 'live_dc', system: 'dc110', zone: '2E', from: 'KM4(-2)', to: 'Q9/Q10/Q38/Q31/Q89', upstream: 'Q30', desc: '原图独立负载母线（不经Q19！）：给照明、单相逆变、应急灯与监控供电' },
    { id: '+108', label: '+108', name: 'Q31→KM7应急灯正', type: 'live_dc', system: 'dc110', zone: '5E', from: 'Q31(2)', to: 'KM7(1+)', upstream: 'Q31', desc: '应急灯空开Q31出线至KM7触头' },
    { id: '+140', label: '+140', name: '单相逆变器输入正', type: 'live_dc', system: 'dc110', zone: '3E', from: 'Q38(2)', to: '单相逆变器(+)', upstream: 'Q38', desc: '去单相逆变器的DC110V电源正线' },
    { id: '-140', label: '-140', name: '单相逆变器输入负', type: 'negative', system: 'dc110', zone: '3E', from: '单相逆变器(-)', to: '-110', upstream: 'Q38', desc: '去单相逆变器的DC110V电源负线，甩断则单相逆变器停机，交流插座无电' },
    { id: '+189', label: '+189', name: '视频监控正线', type: 'live_dc', system: 'dc110', zone: '3E', from: 'Q89(2)', to: '视频监控装置(+)', upstream: 'Q89', desc: '视频监控装置DC110V正线' },
    { id: '-189', label: '-189', name: '视频监控负线', type: 'negative', system: 'dc110', zone: '3E', from: '视频监控装置(-)', to: '-110', upstream: 'Q89', desc: '视频监控装置DC110V负线' },

    // ==================== 6. 空开内部故障 (技能比赛高频考点) ====================
    { id: 'BK_Q4_NEG', label: 'Q4(3-4)', name: 'Q4空开负极极假合闸/不通', type: 'breaker_fault', system: 'dc110', zone: '5A', from: 'Q4(3: -111)', to: 'Q4(4: -112)', upstream: null, desc: '空开手柄在“合位”，但负极触头(3-4)内部断开！上口-111正常而下口-112失电，空调全停机，外观极易误判。' },
    { id: 'BK_Q11_PH', label: 'Q11(V相)', name: 'Q11总空开单极触头烧蚀', type: 'breaker_fault', system: 'hvac', zone: '4B', from: 'Q11(3: V1)', to: 'Q11(4: V11)', upstream: null, desc: '手柄在合位但V相内部触头烧蚀断开，导致空调机组1风机与压缩机全部缺相运行并过载跳闸！' },
    { id: 'BK_Q5_HIGHR', label: 'Q5触头', name: 'Q5排风机空开触头氧化高阻', type: 'breaker_fault', system: 'ac_neutral', zone: '2D', from: 'Q5(1: U3)', to: 'Q5(2: U7)', upstream: null, desc: '空开触头氧化接触电阻大，空载测电压看似正常，带载后压降严重导致排风机PFJ无力或停转。' },
    { id: 'BK_Q1_NEG', label: 'Q1(3-4)', name: 'Q1主断路器负极极不通', type: 'breaker_fault', system: 'dc600', zone: '2A', from: 'Q1(3: -601)', to: 'Q1(4: -611)', upstream: null, desc: 'I路主断路器Q1手柄在合位，+611正极正常，但负极极(3-4)内部断开，I路无法形成回路输出。' },
    { id: 'BK_Q19_TRIP', label: 'Q19机构', name: 'Q19脱扣机构故障/误脱扣', type: 'breaker_fault', system: 'dc110', zone: '2E', from: 'Q19(1: +113)', to: 'Q19(2: +111)', upstream: null, desc: '无短路却无法可靠闭合保持，导致全柜DC110V控制电源+111失电。' },

    // ==================== 7. 接触器主/辅助触点、线圈与1A测量保险 ====================
    { id: 'KM1_MAIN_STUCK', label: 'KM1主触粘连', name: 'KM1主触点烧结粘连', type: 'contactor_fault', system: 'dc600', zone: '2A', from: 'KM1(+1/-3)', to: 'KM1(-2/+4)', upstream: null, desc: 'SA1打至“停止”或发急断命令后，KM1主触点仍粘连不断开，DC600V母线持续带电（极度危险！）。' },
    { id: 'KM2_NC', label: 'KM2常闭', name: 'KM2常闭互锁触点', type: 'contactor_fault', contactMode: true, system: 'dc110', zone: '4A', from: '540', to: '+191(KA10)', upstream: null, desc: 'KM2常闭互锁触点(540→+191)：可设定断路/甩线、虚接高阻或短路/粘连。断开时I路前置继电器KA10与KM1无法吸合；粘连时失去II/I互锁保护！' },
    { id: 'KM1_COIL', label: 'KM1线圈', name: 'KM1线圈断路', type: 'contactor_fault', system: 'dc110', zone: '5B', from: 'KM1(A1:+151)', to: 'KM1(A2:-111)', upstream: null, desc: '万用表电压档测线圈A1/A2两端有DC110V但KM1不吸合；断电用Ω档测阻值为OL（正常约180Ω）。' },
    { id: 'KM1_AUX_FB', label: 'KM1辅(521)', name: 'KM1常开辅助反馈触点(521)', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7B', from: 'KM1常开', to: 'PLC1-521', upstream: null, desc: 'KM1常开辅助反馈触点(521)：断路/虚接时PLC1误报I路故障、HL1亮红灯；粘连时KM1释放仍误报I路有电！' },
    { id: 'KM16_MAIN_U', label: 'KM16主触', name: 'KM16压缩机1-1主触点', type: 'contactor_fault', contactMode: true, system: 'hvac', zone: '4B', from: 'KM16(1: U1)', to: 'KM16(2: U16)', upstream: null, desc: 'KM16主触点：断路/甩线模拟U相烧蚀缺相（电流飙至~1.73倍触发FA16跳闸）；虚接高阻过热跳闸；短路/粘连时停机压缩机仍带电运转！' },
    { id: 'FU5_FUSE', label: 'FU5(1A)', name: 'I路电压测量熔断器熔断', type: 'contactor_fault', system: 'dc600', zone: '2A', from: '+610', to: 'JK1(A1)', upstream: null, desc: '主回路DC600V完全正常，但1A测量保险FU5熔断，JK1采样为0导致PLC误判I路失压！' },
    { id: 'VD0_DIODE', label: 'VD0二极管', name: '供电允许续流/隔离二极管开路', type: 'contactor_fault', system: 'dc110', zone: '4A', from: '干线198', to: '198A→KM3', upstream: null, desc: '外部198信号正常，但VD0开路导致198A无电、KM3不吸合。' },
    { id: 'FP11_SW', label: 'FP11压力', name: '压缩机1-1压力开关断开', type: 'contactor_fault', system: 'hvac', zone: '7A', from: '187', to: 'KM16线圈', upstream: null, desc: '通风机运行正常，但FP11高/低压压力开关断开闭锁KM16，仅压缩机1-1不启动。' },

    // ==================== 8. 空调制冷循环与机电联动故障 (KLD-29 1号机组) ====================
    { id: 'HVAC_LP1_LEAK', label: 'LP1/冷媒1', name: '系统1制冷铜管漏点/充注量', type: 'hvac_mech', faultProfile: 'refrigerant', system: 'hvac', zone: '制冷1', from: '制冷铜管1', to: 'LP1(FP11)', upstream: null, desc: '系统1制冷剂状态：铜管漏点泄漏(低压跌至0.14MPa触发LP1)、制冷剂加少(高低压偏低、电流偏小)或制冷剂加多(高压与电流升高、易跳HP1)。' },
    { id: 'HVAC_HP1_DIRTY', label: 'HP1/冷凝1', name: '冷凝器1表面灰尘/高压保护', type: 'hvac_mech', faultProfile: 'condenser_dust', system: 'hvac', zone: '制冷1', from: '冷凝器1', to: 'HP1(FP11)', upstream: null, desc: '冷凝器1灰尘脏堵分级：轻微灰尘(高压与电流略升)、中度灰尘(高压与电流显著升高)或重度灰尘全堵(≥2.9±0.1MPa跳HP1)。' },
    { id: 'HVAC_FILTER1_CLOG', label: '过滤1', name: '干燥过滤器1/毛细管堵塞', type: 'hvac_mech', faultProfile: 'filter_drier', system: 'hvac', zone: '制冷1', from: '干燥过滤1', to: '毛细管1', upstream: null, desc: '系统1干燥过滤器：可设半堵塞(高压略升、低压偏低、前后温差结露但未停机)或全堵塞/冰堵(低压骤降至0.13MPa触发LP1停机)。' },
    { id: 'HVAC_LP2_LEAK', label: 'LP2/冷媒2', name: '系统2制冷铜管漏点/充注量', type: 'hvac_mech', faultProfile: 'refrigerant', system: 'hvac', zone: '制冷1', from: '制冷铜管2', to: 'LP2(FP12)', upstream: null, desc: '系统2制冷剂状态：铜管漏点泄漏、制冷剂加少或制冷剂加多。' },
    { id: 'HVAC_HP2_DIRTY', label: 'HP2/冷凝2', name: '冷凝器2表面灰尘/高压保护', type: 'hvac_mech', faultProfile: 'condenser_dust', system: 'hvac', zone: '制冷1', from: '冷凝器2', to: 'HP2(FP12)', upstream: null, desc: '冷凝器2灰尘脏堵分级：轻微灰尘、中度灰尘或重度灰尘全堵(跳HP2)。' },
    { id: 'HVAC_FILTER2_CLOG', label: '过滤2', name: '干燥过滤器2/毛细管堵塞', type: 'hvac_mech', faultProfile: 'filter_drier', system: 'hvac', zone: '制冷1', from: '干燥过滤2', to: '毛细管2', upstream: null, desc: '系统2干燥过滤器：可设半堵塞或全堵塞/冰堵。' },
    { id: 'HVAC_EVAP1_DIRTY', label: '蒸发1脏堵', name: '蒸发器1表面灰尘脏堵', type: 'hvac_mech', faultProfile: 'evaporator_dust', system: 'hvac', zone: '制冷1', from: '蒸发器1翅片', to: '风道/LP1·LP2', upstream: null, desc: '蒸发器1灰尘脏堵分级：轻微灰尘(低压与电流略降)、中度灰尘(结霜风险、低压明显偏低)或重度灰尘全堵(跳LP保护；制暖易触发70±5℃超温)。' },
    { id: 'HVAC_EVAP_REV1', label: '蒸发风机1反转', name: '1号机组蒸发风机反转', type: 'hvac_mech', faultProfile: 'fan_reverse', system: 'hvac', zone: '制冷1', from: 'M11/M12相序', to: '蒸发风道1', upstream: null, desc: '机组1蒸发风机反转：风量骤降，制冷时蒸发压力骤降结霜并触发LP保护；制暖时风道积热触发预热器70±5℃超温保护(FT13/FT14)！' },
    { id: 'HVAC_COND_REV1', label: '冷凝风机1反转', name: '1号机组冷凝风机反转', type: 'hvac_mech', faultProfile: 'fan_reverse', system: 'hvac', zone: '制冷1', from: 'M14相序', to: '冷凝风道1', upstream: null, desc: '机组1冷凝风机反转：热风回流散热失效，高压飙升≥3.0MPa并致压缩机电流飙升，触发HP1/HP2高压保护停机！' },
    { id: 'HVAC_HP2_SW', label: 'HP2开关', name: '系统2高压开关误断开', type: 'hvac_mech', system: 'hvac', zone: '7A', from: '287', to: '289→KM17', upstream: null, desc: '系统2压力正常但高压开关HP2(FP12)触点开路，闭锁压缩机1-2 KM17。' },
    { id: 'HVAC_FT13_OT', label: 'FT13超温', name: '预热器1-1超温保护(70±5℃)', type: 'hvac_mech', system: 'hvac', zone: '7A', from: '63', to: '64→KM18', upstream: null, desc: '空气预热器1-1超温保护FT13（动作定值 70±5℃）断开，制暖工况下切断63→64→KM18，预热器DR11停止加热。' },
    { id: 'HVAC_FT14_OT', label: 'FT14超温', name: '预热器1-2超温保护(70±5℃)', type: 'hvac_mech', system: 'hvac', zone: '7A', from: '43', to: '44→KM19', upstream: null, desc: '空气预热器1-2超温保护FT14（动作定值 70±5℃）断开，制暖工况下切断43→44→KM19，预热器DR12停止加热。' },
    { id: 'KM14_COIL', label: 'KM14线圈', name: '冷凝风机接触器线圈断路', type: 'hvac_mech', faultProfile: 'coil', system: 'hvac', zone: '8C', from: '556', to: 'KM14(-112)', upstream: null, desc: '冷凝风机M14无法启动，按控制链电气互锁直接闭锁压缩机1-1/1-2，防止无散热憋压！' },
    { id: 'FR14_NC', label: 'FR14热继', name: '冷凝风机14热继电器FR14', type: 'hvac_mech', contactMode: true, faultProfile: 'thermal_relay', system: 'hvac', zone: '8C', from: '556', to: 'KM14/530', upstream: null, desc: 'FR14热保护器：支持过热、过流过载、三相电流不平衡、缺相保护及触点断路/虚接/短路故障，动作后经530报警并联锁停压缩机。' },
    { id: 'FR11_NC', label: 'FR11热继', name: '通风机1弱风热继电器FR11', type: 'hvac_mech', contactMode: true, faultProfile: 'thermal_relay', system: 'hvac', zone: '8C', from: '554', to: 'KM11/508', upstream: null, desc: 'FR11热保护器：支持过热、过流过载、三相电流不平衡、缺相保护及触点断路/虚接/短路故障，动作后经508报警并切断弱风KM11。' },
    { id: 'FR12_NC', label: 'FR12热继', name: '通风机1强风热继电器FR12', type: 'hvac_mech', contactMode: true, faultProfile: 'thermal_relay', system: 'hvac', zone: '8C', from: '555', to: 'KM12/510', upstream: 'Q4', desc: 'FR12热保护器：支持过热、过流过载、三相电流不平衡、缺相保护及触点断路/虚接/短路故障，动作后经510报警并联锁停冷凝风机与压缩机。' },

    // ==================== 9. 2号空调机组对称控制与制冷故障 (KLD-29) ====================
    { id: 'FR21_NC', label: 'FR21热继', name: '通风机2弱风热继电器FR21', type: 'hvac_mech', contactMode: true, faultProfile: 'thermal_relay', system: 'hvac', zone: '8C', from: '564', to: 'KM21/509', upstream: null, desc: 'FR21热保护器：支持过热、过流过载、三相电流不平衡、缺相保护及触点断路/虚接/短路故障，动作后经509报警并切断2号弱风KM21。' },
    { id: 'FR22_NC', label: 'FR22热继', name: '通风机2强风热继电器FR22', type: 'hvac_mech', contactMode: true, faultProfile: 'thermal_relay', system: 'hvac', zone: '8C', from: '565', to: 'KM22/511', upstream: 'Q4', desc: 'FR22热保护器：支持过热、过流过载、三相电流不平衡、缺相保护及触点断路/虚接/短路故障，动作后经511报警并联锁停M24/M26/M27。' },
    { id: 'FR24_NC', label: 'FR24热继', name: '冷凝风机24热继电器FR24', type: 'hvac_mech', contactMode: true, faultProfile: 'thermal_relay', system: 'hvac', zone: '8C', from: '566', to: 'KM24/531', upstream: null, desc: 'FR24(4.3A)热保护器：支持过热、过流过载、三相电流不平衡、缺相保护及触点断路/虚接/短路故障，动作后经531报警并联锁停压缩机2。' },
    { id: 'KM24_COIL', label: 'KM24线圈', name: '冷凝风机24接触器线圈断路', type: 'contactor_fault', faultProfile: 'coil', system: 'hvac', zone: '8C', from: '566', to: 'KM24(-112)', upstream: null, desc: 'KM24线圈断路致冷凝风机24停转，电气联锁闭锁压缩机2-1/2-2。' },
    { id: 'KM26_MAIN_U', label: 'KM26主触', name: '压缩机2-1主触点KM26', type: 'contactor_fault', contactMode: true, system: 'hvac', zone: '4C', from: 'KM26(1: U2)', to: 'KM26(2: U26)', upstream: null, desc: 'KM26主触点：断路模拟U相烧蚀缺相触发FA26过载跳闸；虚接高阻压降过热；短路/粘连时停机压机仍带电运转！' },
    { id: 'FP21_SW', label: 'FP21压力', name: '压缩机2-1压力开关断开', type: 'hvac_mech', system: 'hvac', zone: '7A', from: '387', to: '389→KM26', upstream: null, desc: '2号机组压力开关FP21动作/开路，闭锁压缩机2-1 KM26。' },
    { id: 'HVAC_LP3_LEAK', label: 'LP3/冷媒3', name: '系统3制冷铜管漏点/充注量', type: 'hvac_mech', faultProfile: 'refrigerant', system: 'hvac', zone: '制冷2', from: '制冷铜管3', to: 'LP3(FP21)', upstream: null, desc: '2号机组系统3制冷剂状态：铜管漏点泄漏、制冷剂加少或制冷剂加多。' },
    { id: 'HVAC_HP3_DIRTY', label: 'HP3/冷凝3', name: '冷凝器3表面灰尘/高压保护', type: 'hvac_mech', faultProfile: 'condenser_dust', system: 'hvac', zone: '制冷2', from: '冷凝器3', to: 'HP3(FP21)', upstream: null, desc: '冷凝器3灰尘脏堵分级：轻微灰尘、中度灰尘或重度灰尘全堵(跳HP3)。' },
    { id: 'HVAC_FILTER3_CLOG', label: '过滤3', name: '干燥过滤器3/毛细管堵塞', type: 'hvac_mech', faultProfile: 'filter_drier', system: 'hvac', zone: '制冷2', from: '干燥过滤3', to: '毛细管3', upstream: null, desc: '系统3干燥过滤器：可设半堵塞或全堵塞/冰堵。' },
    { id: 'HVAC_LP4_LEAK', label: 'LP4/冷媒4', name: '系统4制冷铜管漏点/充注量', type: 'hvac_mech', faultProfile: 'refrigerant', system: 'hvac', zone: '制冷2', from: '制冷铜管4', to: 'LP4(FP22)', upstream: null, desc: '2号机组系统4制冷剂状态：铜管漏点泄漏、制冷剂加少或制冷剂加多。' },
    { id: 'HVAC_HP4_DIRTY', label: 'HP4/冷凝4', name: '冷凝器4表面灰尘/高压保护', type: 'hvac_mech', faultProfile: 'condenser_dust', system: 'hvac', zone: '制冷2', from: '冷凝器4', to: 'HP4(FP22)', upstream: null, desc: '冷凝器4灰尘脏堵分级：轻微灰尘、中度灰尘或重度灰尘全堵(跳HP4)。' },
    { id: 'HVAC_FILTER4_CLOG', label: '过滤4', name: '干燥过滤器4/毛细管堵塞', type: 'hvac_mech', faultProfile: 'filter_drier', system: 'hvac', zone: '制冷2', from: '干燥过滤4', to: '毛细管4', upstream: null, desc: '系统4干燥过滤器：可设半堵塞或全堵塞/冰堵。' },
    { id: 'HVAC_EVAP2_DIRTY', label: '蒸发2脏堵', name: '蒸发器2表面灰尘脏堵', type: 'hvac_mech', faultProfile: 'evaporator_dust', system: 'hvac', zone: '制冷2', from: '蒸发器2翅片', to: '风道/LP3·LP4', upstream: null, desc: '蒸发器2灰尘脏堵分级：轻微灰尘、中度灰尘或重度灰尘全堵(跳LP保护；制暖易触发70±5℃超温)。' },
    { id: 'HVAC_EVAP_REV2', label: '蒸发风机2反转', name: '2号机组蒸发风机反转', type: 'hvac_mech', faultProfile: 'fan_reverse', system: 'hvac', zone: '制冷2', from: 'M21/M22相序', to: '蒸发风道2', upstream: null, desc: '机组2蒸发风机反转：制冷时低压骤降跳LP；制暖时风道积热触发预热器70±5℃超温保护(FT23/FT24)！' },
    { id: 'HVAC_COND_REV2', label: '冷凝风机2反转', name: '2号机组冷凝风机反转', type: 'hvac_mech', faultProfile: 'fan_reverse', system: 'hvac', zone: '制冷2', from: 'M24相序', to: '冷凝风道2', upstream: null, desc: '机组2冷凝风机反转：热风回流散热失效，高压与电流飙升触发HP3/HP4高压保护！' },
    { id: 'HVAC_HP4_SW', label: 'HP4开关', name: '系统4高压开关误断开', type: 'hvac_mech', system: 'hvac', zone: '7A', from: '487', to: '489→KM27', upstream: null, desc: '2号机组系统4压力正常但高压开关HP4(FP22)触点开路，闭锁压缩机2-2 KM27。' },
    { id: 'HVAC_FT23_OT', label: 'FT23超温', name: '预热器2-1超温保护(70±5℃)', type: 'hvac_mech', system: 'hvac', zone: '7A', from: '67', to: '68→KM28', upstream: null, desc: '制暖工况下预热器2-1超温保护FT23（动作定值 70±5℃）断开，停止DR21加热。' },
    { id: 'HVAC_FT24_OT', label: 'FT24超温', name: '预热器2-2超温保护(70±5℃)', type: 'hvac_mech', system: 'hvac', zone: '7A', from: '47', to: '48→KM29', upstream: null, desc: '制暖工况下预热器2-2超温保护FT24（动作定值 70±5℃）断开，停止DR22加热。' },

    // ==================== 10. 测量/电源熔断器与 DC110V 全部辅助回路 ====================
    { id: 'FU7_FUSE', label: 'FU7(1A)', name: 'I路负极测量熔断器 FU7 (1A)', type: 'contactor_fault', faultProfile: 'fuse', system: 'dc600', zone: '2A', from: '-610', to: 'JK1(-613)', upstream: null, desc: 'FU7(1A)熔断后JK1失去-613回流，I路DC600V电压采样归零，自动模式下误判I路失压切向II路。' },
    { id: 'FU35_FUSE', label: 'FU35(1A)', name: 'I路对地正极熔断器 FU35 (1A)', type: 'contactor_fault', faultProfile: 'fuse', system: 'dc600', zone: '2A', from: '+610', to: 'JK11(+614)', upstream: null, desc: 'FU35(1A)熔断导致JK11失去I路正对地采样信号，PLC2 A18报警。' },
    { id: 'FU37_FUSE', label: 'FU37(1A)', name: 'I路对地PE熔断器 FU37 (1A)', type: 'contactor_fault', faultProfile: 'fuse', system: 'dc600', zone: '2A', from: 'JK11(-614)', to: 'PE', upstream: null, desc: 'FU37(1A)熔断导致JK11失去PE参考地，PLC2 A18对地电压采样失真/报警。' },
    { id: 'FU6_FUSE', label: 'FU6(1A)', name: 'II路电压测量熔断器 FU6 (1A)', type: 'contactor_fault', faultProfile: 'fuse', system: 'dc600', zone: '2A', from: '+620', to: 'JK2(A2)', upstream: null, desc: 'II路主回路600V正常，但1A测量保险FU6熔断致JK2采样为0，PLC2误判II路失压。' },
    { id: 'FU8_FUSE', label: 'FU8(1A)', name: 'II路负极测量熔断器 FU8 (1A)', type: 'contactor_fault', faultProfile: 'fuse', system: 'dc600', zone: '2A', from: '-620', to: 'JK2(-623)', upstream: null, desc: 'FU8(1A)熔断后JK2失去-623回流，II路DC600V电压采样归零，PLC2误判II路失压。' },
    { id: 'FU36_FUSE', label: 'FU36(1A)', name: 'II路对地正极熔断器 FU36 (1A)', type: 'contactor_fault', faultProfile: 'fuse', system: 'dc600', zone: '2A', from: '+620', to: 'JK12(+624)', upstream: null, desc: 'FU36(1A)熔断导致JK12失去II路正对地采样信号，PLC2 A19报警。' },
    { id: 'FU38_FUSE', label: 'FU38(1A)', name: 'II路对地PE熔断器 FU38 (1A)', type: 'contactor_fault', faultProfile: 'fuse', system: 'dc600', zone: '2A', from: 'JK12(-624)', to: 'PE', upstream: null, desc: 'FU38(1A)熔断导致JK12失去PE参考地，PLC2 A19对地电压采样失真/报警。' },
    { id: 'FU1_FUSE', label: 'FU1(32A)', name: '客室电热I主熔断器 FU1 熔断', type: 'contactor_fault', faultProfile: 'fuse', system: 'dc600', zone: '2B', from: '+600', to: '+605(Q15)', upstream: 'FU1', desc: 'FU1(32A)熔芯熔断，客室电热I支路+605/DR15失电。' },
    { id: 'FU2_FUSE', label: 'FU2(32A)', name: '客室电热II主熔断器 FU2 熔断', type: 'contactor_fault', faultProfile: 'fuse', system: 'dc600', zone: '3B', from: '+600', to: '+606(Q16)', upstream: 'FU2', desc: 'FU2(32A)熔芯熔断，客室电热II支路+606/DR16失电。' },
    { id: 'FU20_FUSE', label: 'FU20(1A)', name: '逆变器1电压测量保险 FU20 (1A)', type: 'contactor_fault', faultProfile: 'fuse', system: 'ac_main', zone: '2B', from: 'U1', to: 'JK9(U1A)', upstream: null, desc: 'NBQ1实际输出正常，但FU20熔断致JK9电压采样为0，误报逆变器1电压异常。' },
    { id: 'FU21_FUSE', label: 'FU21(1A)', name: '逆变器1 W相测量保险 FU21 (1A)', type: 'contactor_fault', faultProfile: 'fuse', system: 'ac_main', zone: '2B', from: 'W1', to: 'JK9(W1A)', upstream: null, desc: 'FU21(1A)熔断致JK9失去W1A线电压参考，误报逆变器1电压异常。' },
    { id: 'FU22_FUSE', label: 'FU22(1A)', name: '逆变器2电压测量保险 FU22 (1A)', type: 'contactor_fault', faultProfile: 'fuse', system: 'ac_main', zone: '2B', from: 'U2', to: 'JK10(U2A)', upstream: null, desc: 'NBQ2实际输出正常，但FU22熔断致JK10电压采样为0，误报逆变器2电压异常。' },
    { id: 'FU23_FUSE', label: 'FU23(1A)', name: '逆变器2 W相测量保险 FU23 (1A)', type: 'contactor_fault', faultProfile: 'fuse', system: 'ac_main', zone: '2B', from: 'W2', to: 'JK10(W2A)', upstream: null, desc: 'FU23(1A)熔断致JK10失去W2A线电压参考，误报逆变器2电压异常。' },
    { id: 'FU13_FUSE', label: 'FU13(3A)', name: '防滑器正极保险 FU13 熔断', type: 'contactor_fault', faultProfile: 'fuse', system: 'dc110', zone: '5E', from: '+110', to: '+115(FHQ)', upstream: 'FU13', desc: 'FU13(3A)熔断导致铁科院防滑器FHQ失电。' },
    { id: 'FU14_FUSE', label: 'FU14(3A)', name: '防滑器负极保险 FU14 熔断', type: 'contactor_fault', faultProfile: 'fuse', system: 'dc110', zone: '5E', from: 'FHQ(-115)', to: '-110', upstream: 'FU14', desc: 'FU14(3A)熔断导致铁科院防滑器FHQ负端开路失电。' },
    { id: 'FU16_FUSE', label: 'FU16(5A)', name: 'DY1电源熔断器 FU16 熔断', type: 'contactor_fault', faultProfile: 'fuse', system: 'plc', zone: '5B', from: '+111', to: '+114(DY1)', upstream: 'FU16', desc: 'FU16(5A)熔断致DY1电源失电，DC24V与±12V全部丢失，PLC离线。' },
    { id: 'FU18_FUSE', label: 'FU18(1A)', name: '轴报/照明控制箱保险 FU18 熔断', type: 'contactor_fault', faultProfile: 'fuse', system: 'dc110', zone: '4E', from: '+110', to: '+110C', upstream: 'FU18', desc: 'FU18(1A)熔断导致轴报记录仪及照明控制箱失电。' },
    { id: 'DC110_LEAK', label: 'DC110V漏电', name: 'DC110V 系统对车体绝缘漏电', type: 'contactor_fault', faultProfile: 'dc110_leak', system: 'dc110', zone: '1E', from: '+113/-111', to: 'PE车体地', upstream: null, desc: '模拟DC110V控制/负载回路对车体绝缘下降漏电，DC110V漏电电流升高并由JK13/TLMK采集报警。' },
    { id: 'FU15_FUSE', label: 'FU15(3A)', name: '尾灯48V电源DY2输入保险熔断', type: 'contactor_fault', system: 'dc48', zone: '6E', from: '+113', to: '+148(DY2)', upstream: 'FU15', desc: 'DY2尾灯工作电源模块失电，+48V1/-48V无输出，列车尾灯熄灭。' },
    { id: '+148', label: '+148', name: 'DY2尾灯电源输入正', type: 'live_dc', system: 'dc48', zone: '6E', from: 'FU15(3A)', to: 'DY2(DC110V+)', upstream: 'FU15', desc: '经FU15(3A)送入DY2尾灯工作电源的DC110V正线' },
    { id: 'FU11_FUSE', label: 'FU11(3A)', name: '尾灯48V输出保险熔断', type: 'contactor_fault', system: 'dc48', zone: '6E', from: 'DY2(+48V)', to: '+48V1', upstream: 'FU11', desc: 'DY2输入正常，但48V输出侧FU11(3A)熔断，尾灯插座无48V输出。' },
    { id: '+48V1', label: '+48V1', name: '尾灯工作电源正线', type: 'live_dc', system: 'dc48', zone: '6E', from: 'FU11(3A)', to: '尾灯插座(+48V1)', upstream: 'FU11', desc: 'DY2输出至列车尾灯插座的DC48V正极供电线' },
    { id: '-48V', label: '-48V', name: '尾灯工作电源负线', type: 'negative', system: 'dc48', zone: '6E', from: '尾灯插座(-48V)', to: 'DY2(-48V)', upstream: 'FU11', desc: '列车尾灯DC48V回流负线，断开致尾灯熄灭且负端对地浮空48V' },
    { id: 'FU24_FUSE', label: 'FU24(3A)', name: '列尾48V电源DY3输入保险熔断', type: 'contactor_fault', system: 'dc48', zone: '6E', from: '+113', to: '+158(DY3)', upstream: 'FU24', desc: 'DY3列尾电源模块失电，+48V3/-48V1无输出。' },
    { id: '+158', label: '+158', name: 'DY3列尾电源输入正', type: 'live_dc', system: 'dc48', zone: '6E', from: 'FU24(3A)', to: 'DY3(DC110V+)', upstream: 'FU24', desc: '经FU24(3A)送入DY3列尾电源模块的DC110V正线' },
    { id: 'FU25_FUSE', label: 'FU25(3A)', name: '列尾48V输出保险熔断', type: 'contactor_fault', system: 'dc48', zone: '6E', from: 'DY3(+48V2)', to: '+48V3', upstream: 'FU25', desc: 'DY3输入正常，但48V输出侧FU25(3A)熔断，列尾装置无48V输出。' },
    { id: '+48V3', label: '+48V3', name: '列尾电源输出正线', type: 'live_dc', system: 'dc48', zone: '6E', from: 'FU25(3A)', to: '列尾装置(+48V3)', upstream: 'FU25', desc: 'DY3输出至列尾安全防护装置的DC48V正极供电线' },
    { id: '-48V1', label: '-48V1', name: '列尾电源输出负线', type: 'negative', system: 'dc48', zone: '6E', from: '列尾装置(-48V1)', to: 'DY3(-48V1)', upstream: 'FU25', desc: '列尾装置DC48V回流负线，断开致列尾装置失电且负端对地浮空48V' },
    { id: 'FU12_FUSE', label: 'FU12(1A)', name: 'ZWY轴温仪电源保险熔断', type: 'contactor_fault', system: 'dc110', zone: '4E', from: '+116', to: 'ZWY轴温仪', upstream: 'FU12', desc: 'FU12熔断导致ZWY轴温报警仪失电停机。' },
    { id: '+116', label: '+116', name: 'ZWY轴温仪/声光指示正线', type: 'live_dc', system: 'dc110', zone: '4E', from: 'FU12(1A)', to: 'ZWY轴温仪/声光指示', upstream: 'FU12', desc: '经FU12(1A)送往ZWY轴温报警仪与声光指示照明的DC110V正线。' },
    { id: '+110C', label: '+110C', name: '轴报记录仪/照明控制箱正线', type: 'live_dc', system: 'dc110', zone: '4E', from: 'FU18(1A)', to: '轴报记录仪/照明控制箱', upstream: 'FU18', desc: '经FU18(1A)送往轴报记录仪(广播电源箱)及照明控制箱报警回路的DC110V正线。' },
    { id: '+160', label: '+160', name: '无线局域网控制正线', type: 'live_dc', system: 'dc110', zone: '3E', from: 'Q55(1A)', to: '无线局域网控制', upstream: 'Q55', desc: '经Q55(1A)送往无线局域网控制装置的DC110V正线。' },
    { id: '+115', label: '+115', name: '防滑器FHQ电源正线', type: 'live_dc', system: 'dc110', zone: '5E', from: 'FU13(3A)', to: 'FHQ铁科院防滑器(+)', upstream: 'FU13', desc: '经FU13(3A)送往铁科院防滑器FHQ的DC110V正极供电线。' },
    { id: '-115', label: '-115', name: '防滑器FHQ电源负线', type: 'negative', system: 'dc110', zone: '5E', from: 'FHQ铁科院防滑器(-)', to: 'FU14(3A)', upstream: 'FU14', desc: '经FU14(3A)回流的铁科院防滑器FHQ负极线。' },
    { id: '+130', label: '+130', name: '充电机控制电源正线', type: 'live_dc', system: 'dc110', zone: '2E', from: 'Q36(6A)', to: 'CDQ控制端', upstream: 'Q36', desc: '断线或Q36断开导致充电机CDQ控制失电停止充电，转由蓄电池供电。' },
    { id: '+135', label: '+135', name: '逆变器控制电源正线', type: 'live_dc', system: 'dc110', zone: '2E', from: 'Q35(6A)', to: 'NBQ1/NBQ2控制', upstream: 'Q35', desc: '断线或Q35断开导致逆变器NBQ1/NBQ2停止逆变输出，AC380V/220V全部失电！' },
    { id: '+122', label: '+122', name: '开水炉控制正线', type: 'live_dc', system: 'dc110', zone: '3E', from: 'Q37(3A)', to: '开水炉控制', upstream: 'Q37', desc: '断线导致电开水炉控制系统失电。' },
    { id: '+129', label: '+129', name: 'TCKZ/集便控制正线', type: 'live_dc', system: 'dc110', zone: '3E', from: 'Q29(10A)', to: 'TCKZ/集便', upstream: 'Q29', desc: '断线导致集便器控制器失电。' },
    { id: '+136', label: '+136', name: '厕所无人显示正线', type: 'live_dc', system: 'dc110', zone: '2E', from: 'Q45(3A)', to: '无人显示', upstream: 'Q45', desc: '断线导致厕所无人显示指示熄灭。' },
    { id: '+132', label: '+132', name: '洗脸室灯正线', type: 'live_dc', system: 'dc110', zone: '4E', from: 'Q32(3A)', to: '洗脸室灯', upstream: 'Q32', desc: '断线导致洗脸室灯熄灭。' },
    { id: '+131', label: '+131', name: '应急灯输出正线', type: 'live_dc', system: 'dc110', zone: '5E', from: 'Q31/KM7', to: '应急灯', upstream: 'Q31', desc: '断线导致应急灯在失主电时无法点亮。' },
    { id: '+143', label: '+143', name: '检修灯正线', type: 'live_dc', system: 'dc110', zone: '5E', from: 'Q43(3A)', to: '检修灯', upstream: 'Q43', desc: '断线导致柜内检修灯无电。' },
    { id: '+117A', label: '+117A', name: '列车侧灯电源正线', type: 'live_dc', system: 'dc110', zone: '7E', from: 'Q12(2A)', to: 'VD3→侧灯', upstream: 'Q12', desc: '断线导致列车侧灯电源中断。' },
    { id: 'FU10_FUSE', label: 'FU10熔断', name: '蓄电池电压采样熔断器 FU10 (1A)', type: 'contactor_fault', system: 'dc110', zone: '2E', from: '+142', to: '+142A(JK5)', upstream: null, desc: 'FU10(1A) 熔断导致蓄电池电压传感器 JK5 采样失电，PLC1 A5 报警。' },
    { id: 'FU41_FUSE', label: 'FU41熔断', name: 'DC110V正对地采样熔断器 FU41 (1A)', type: 'contactor_fault', system: 'dc110', zone: '2E', from: '+113', to: '+113D(JK14)', upstream: null, desc: 'FU41(1A) 熔断导致正对地传感器 JK14 采样失电，PLC2 A83 报警。' },
    { id: 'FU9_FUSE', label: 'FU9熔断', name: 'DC110V母线电压采样熔断器 FU9 (1A)', type: 'contactor_fault', system: 'dc110', zone: '2E', from: '+113', to: '+113A(JK4)', upstream: null, desc: 'FU9(1A) 熔断导致母线电压传感器 JK4 采样失电，PLC2 A82 报警。' },
    { id: 'R1_RES', label: 'R1自检电阻', name: 'DC600V绝缘自检限流电阻 R1', type: 'contactor_fault', system: 'dc600', zone: '3A', from: '+118(JK8)', to: '-111', upstream: null, desc: 'R1 自检限流电阻开路，按 SB1 绝缘自检按钮无法产生漏电流报警。' },
    { id: 'VD1_DIODE', label: 'VD1二极管', name: '供电请求隔离二极管 VD1 (+141→SB2)', type: 'contactor_fault', system: 'dc110', zone: '4A', from: 'Q18(+141)', to: 'SB2/干线41', upstream: null, desc: 'VD1 隔离二极管开路，供电请求信号无法送至 SB2 及列车干线41。' },
    { id: 'VD3_DIODE', label: 'VD3二极管', name: '列车侧灯电源隔离二极管 VD3 (Q12)', type: 'contactor_fault', system: 'dc110', zone: '7E', from: '+113', to: 'Q12(侧灯)', upstream: null, desc: 'VD3 隔离二极管开路，列车侧灯电源支路 Q12 无电。' },

    // ==================== 11. 15个霍尔电压/电流/漏电传感器与TLMK调理模块 (问题三) ====================
    { id: 'JK1_FAULT', label: 'JK1传感器', name: 'I路DC600V电压传感器 JK1 (A1)', type: 'sensor_fault', system: 'dc600', zone: '2A', from: '+613/-613', to: 'PLC1/PLC2 A1', upstream: null, desc: 'JK1电压霍尔传感器：可模拟本体故障/信号断线、接线虚接、±12V电源线不接或输出短路满量程误报，自动模式下将导致误判I路失压切II路及HL1红灯！' },
    { id: 'JK2_FAULT', label: 'JK2传感器', name: 'II路DC600V电压传感器 JK2 (A2)', type: 'sensor_fault', system: 'dc600', zone: '2A', from: '+623/-623', to: 'PLC1/PLC2 A2', upstream: null, desc: 'JK2电压霍尔传感器：本体/断线/虚接/±12V不接/短路将导致PLC误判II路失压、HL2亮红灯。' },
    { id: 'JK11_FAULT', label: 'JK11传感器', name: 'I路正对地电压传感器 JK11 (A18)', type: 'sensor_fault', system: 'dc600', zone: '2A', from: '+614/-614', to: 'PLC2 A18', upstream: null, desc: 'JK11检测I路正极对车体电压：异常会导致PLC2 A18对地绝缘监测失真或误报接地偏移。' },
    { id: 'JK12_FAULT', label: 'JK12传感器', name: 'II路正对地电压传感器 JK12 (A19)', type: 'sensor_fault', system: 'dc600', zone: '2A', from: '+624/-624', to: 'PLC2 A19', upstream: null, desc: 'JK12检测II路正极对车体电压：异常会导致PLC2 A19对地监测失真或误报接地。' },
    { id: 'JK8_FAULT', label: 'JK8传感器', name: 'DC600V漏电流传感器 JK8 (A20)', type: 'sensor_fault', system: 'dc600', zone: '3A', from: '穿心CT(+118)', to: 'JYJC/PLC1 A12', upstream: null, desc: 'JK8漏电流霍尔传感器：输出短路/满偏将误报>150mA漏电并点亮HL5红灯；本体/断线/±12V断电将导致绝缘监测盲区（按SB1无法自检报警）！' },
    { id: 'JK3_FAULT', label: 'JK3传感器', name: 'DC600V干线电流传感器 JK3 (A3)', type: 'sensor_fault', system: 'dc600', zone: '3A', from: '+600母线穿心', to: 'PLC1 A3', upstream: null, desc: 'JK3干线电流传感器：本体/断线/虚接/±12V不接/短路导致PLC1 A3干线电流采样失真或误报过流。' },
    { id: 'JK6_FAULT', label: 'JK6传感器', name: '机组1三相电流传感器 JK6 (A6~A8)', type: 'sensor_fault', system: 'hvac', zone: '4B', from: 'U1/V1/W1穿心', to: 'PLC1 A6~A8', upstream: null, desc: 'JK6机组1三相电流传感器：本体/断线/虚接/±12V断电导致电流采集异常；输出短路触发空调过流报警(HL3亮红灯)！' },
    { id: 'JK7_FAULT', label: 'JK7传感器', name: '机组2三相电流传感器 JK7 (A9~A11)', type: 'sensor_fault', system: 'hvac', zone: '4C', from: 'U2/V2/W2穿心', to: 'PLC1 A9~A11', upstream: null, desc: 'JK7机组2三相电流传感器：本体/断线/虚接/±12V断电导致电流采集异常；输出短路触发空调过流报警(HL3亮红灯)！' },
    { id: 'JK9_FAULT', label: 'JK9传感器', name: '逆变器1电压传感器 JK9 (A13~A14)', type: 'sensor_fault', system: 'ac_main', zone: '2B', from: 'NBQ1 U1/V1/W1', to: 'PLC1 A13~A14', upstream: null, desc: 'JK9检测NBQ1输出线电压：异常导致PLC误判逆变器1电压故障并点亮HL4红灯。' },
    { id: 'JK10_FAULT', label: 'JK10传感器', name: '逆变器2电压传感器 JK10 (A15~A16)', type: 'sensor_fault', system: 'ac_main', zone: '2B', from: 'NBQ2 U2/V2/W2', to: 'PLC1 A15~A16', upstream: null, desc: 'JK10检测NBQ2输出线电压：异常导致PLC误判逆变器2电压故障并点亮HL4红灯。' },
    { id: 'JK4_FAULT', label: 'JK4传感器', name: 'DC110V母线电压传感器 JK4 (A82)', type: 'sensor_fault', system: 'dc110', zone: '2E', from: '+113A/-111', to: 'PLC2 A82', upstream: null, desc: 'JK4检测DC110V母线电压：异常导致PLC2 A82读数归零/漂移或过压告警。' },
    { id: 'JK5_FAULT', label: 'JK5传感器', name: 'DC110V蓄电池电压传感器 JK5 (A5)', type: 'sensor_fault', system: 'dc110', zone: '2E', from: '+142A/-111', to: 'PLC1 A5', upstream: null, desc: 'JK5检测蓄电池电压：异常导致PLC1 A5欠/过压监测失真。' },
    { id: 'JK13_FAULT', label: 'JK13传感器', name: 'DC110V漏电流传感器 JK13', type: 'sensor_fault', system: 'dc110', zone: '2E', from: '+118/311/198', to: 'TLMK调理模块', upstream: null, desc: 'JK13 DC110V漏电流霍尔传感器：异常导致TLMK输入与A4漏电流监控失真或误报DC110V接地。' },
    { id: 'JK14_FAULT', label: 'JK14传感器', name: 'DC110V正对地传感器 JK14 (A83)', type: 'sensor_fault', system: 'dc110', zone: '2E', from: '+113D/PE', to: 'PLC2 A83', upstream: null, desc: 'JK14检测DC110V正线对地电压：异常导致PLC2 A83对地监测失真。' },
    { id: 'TLMK_FAULT', label: 'TLMK模块', name: 'DC110V调理模块 TLMK (A4)', type: 'sensor_fault', system: 'dc110', zone: '2E', from: 'JK13/±12V', to: 'PLC1 A4', upstream: null, desc: 'TLMK调理模块：本体损坏/信号断线/虚接/±12V供电不接/输出短路将导致PLC1 A4 DC110V绝缘与电压监测异常。' },

    // ==================== 12. 全部交流接触器与直流接触器主触头 (问题二、七) ====================
    { id: 'KM1_MAIN', label: 'KM1主触', name: 'I路主接触器 KM1 主触头', type: 'contactor_fault', contactMode: true, system: 'dc600', zone: '2A', from: '+611/-611', to: '+600/-600', upstream: null, desc: 'KM1主触头：断路/甩线致I路无法送电；虚接高阻压降发热；短路/粘连致失电仍持续带600V！' },
    { id: 'KM2_MAIN', label: 'KM2主触', name: 'II路主接触器 KM2 主触头', type: 'contactor_fault', contactMode: true, system: 'dc600', zone: '2A', from: '+621/-621', to: '+600/-600', upstream: null, desc: 'KM2主触头：断路/甩线致II路无法送电；虚接高阻发热；短路/粘连致失电不断开（双路并行风险！）' },
    { id: 'KM3_MAIN', label: 'KM3主触', name: '供电允许接触器 KM3 主触头', type: 'contactor_fault', contactMode: true, system: 'dc110', zone: '2E', from: '+110(Q30后)', to: '+113', upstream: null, desc: 'KM3主触头：断路/虚接高阻/短路粘连（影响DC110V供电允许与母线切换支路）。' },
    { id: 'KM4_MAIN', label: 'KM4主触', name: '欠压保护接触器 KM4 主触头', type: 'contactor_fault', contactMode: true, system: 'dc110', zone: '2E', from: '+142', to: '+121', upstream: null, desc: 'KM4主触头：断路/甩线切断+121母线（照明/单逆/监控全失电，可合Q44应急）；短路/粘连致蓄电池<92V无法欠压保护！' },
    { id: 'KM5_MAIN', label: 'KM5主触', name: '半夜灯接触器 KM5 主触头', type: 'contactor_fault', contactMode: true, system: 'dc110', zone: '2E', from: '+102(Q9)', to: '+101(半夜灯)', upstream: null, desc: 'KM5主触头：断路/虚接高阻致半夜灯不亮；短路/粘连致SA4在停止/半灯时半夜灯常亮！' },
    { id: 'KM6_MAIN', label: 'KM6主触', name: '终夜灯接触器 KM6 主触头', type: 'contactor_fault', contactMode: true, system: 'dc110', zone: '2E', from: '+104(Q10)', to: '+103(终夜灯)', upstream: null, desc: 'KM6主触头：断路/虚接高阻致终夜灯不亮；短路/粘连致SA4停止时终夜灯常亮！' },
    { id: 'KM7_MAIN', label: 'KM7主触', name: '应急灯接触器 KM7 主触头', type: 'contactor_fault', contactMode: true, system: 'dc110', zone: '5E', from: '+108(Q31)', to: '+131(应急灯)', upstream: null, desc: 'KM7主触头：断路/虚接高阻致应急灯无法点亮；短路/粘连致应急灯常亮！' },
    { id: 'KM8_MAIN', label: 'KM8主触', name: '客室电热I接触器 KM8 主触头', type: 'contactor_fault', contactMode: true, system: 'dc600', zone: '2C', from: '+605(Q15)', to: '+615(DR15)', upstream: null, desc: 'KM8主触头：断路/虚接高阻致DR15不热；短路/粘连致非制暖工况下DR15持续带DC600V干烧！' },
    { id: 'KM9_MAIN', label: 'KM9主触', name: '客室电热II接触器 KM9 主触头', type: 'contactor_fault', contactMode: true, system: 'dc600', zone: '3C', from: '+606(Q16)', to: '+616(DR16)', upstream: null, desc: 'KM9主触头：断路/虚接高阻致DR16不热；短路/粘连致非制暖工况下DR16持续带DC600V干烧！' },
    { id: 'KM11_MAIN', label: 'KM11主触', name: '弱风1接触器 KM11 主触头', type: 'contactor_fault', contactMode: true, system: 'hvac', zone: '4B', from: 'Q11(U1/V1/W1)', to: 'U11/V11/W11', upstream: null, desc: 'KM11主触头：断路/虚接高阻致机组1弱风不转；短路/粘连致弱风常转且与强风KM12冲突！' },
    { id: 'KM12_MAIN', label: 'KM12主触', name: '强风1接触器 KM12 主触头', type: 'contactor_fault', contactMode: true, system: 'hvac', zone: '4B', from: 'Q11(U1/V1/W1)', to: 'U12/V12/W12', upstream: null, desc: 'KM12主触头：断路/虚接高阻致机组1强风不转；短路/粘连致强风常转风险！' },
    { id: 'KM14_MAIN', label: 'KM14主触', name: '冷凝风机14接触器 KM14 主触头', type: 'contactor_fault', contactMode: true, system: 'hvac', zone: '4B', from: 'Q11(U1/V1/W1)', to: 'U14/V14/W14', upstream: null, desc: 'KM14主触头：断路/虚接高阻致M14冷凝风机不转；短路/粘连致M14常转！' },
    { id: 'KM17_MAIN', label: 'KM17主触', name: '压缩机1-2接触器 KM17 主触头', type: 'contactor_fault', contactMode: true, system: 'hvac', zone: '4B', from: 'Q11(U1/V1/W1)', to: 'U17/V17/W17', upstream: null, desc: 'KM17主触头：断路/虚接高阻致压缩机1-2不启动；短路/粘连致停机压机仍带电运转！' },
    { id: 'KM18_MAIN', label: 'KM18主触', name: '预热1-1接触器 KM18 主触头', type: 'contactor_fault', contactMode: true, system: 'hvac', zone: '3B', from: 'Q13', to: 'U18(DR11)', upstream: null, desc: 'KM18主触头：断路/虚接高阻致DR11不加热；短路/粘连致无风干烧危险！' },
    { id: 'KM19_MAIN', label: 'KM19主触', name: '预热1-2接触器 KM19 主触头', type: 'contactor_fault', contactMode: true, system: 'hvac', zone: '3B', from: 'Q14', to: 'U19(DR12)', upstream: null, desc: 'KM19主触头：断路/虚接高阻致DR12不加热；短路/粘连致无风干烧危险！' },
    { id: 'KM21_MAIN', label: 'KM21主触', name: '弱风2接触器 KM21 主触头', type: 'contactor_fault', contactMode: true, system: 'hvac', zone: '4C', from: 'Q21(U2/V2/W2)', to: 'U21/V21/W21', upstream: null, desc: 'KM21主触头：断路/虚接高阻致机组2弱风不转；短路/粘连致弱风常转！' },
    { id: 'KM22_MAIN', label: 'KM22主触', name: '强风2接触器 KM22 主触头', type: 'contactor_fault', contactMode: true, system: 'hvac', zone: '4C', from: 'Q21(U2/V2/W2)', to: 'U22/V22/W22', upstream: null, desc: 'KM22主触头：断路/虚接高阻致机组2强风不转；短路/粘连致强风常转！' },
    { id: 'KM24_MAIN', label: 'KM24主触', name: '冷凝风机24接触器 KM24 主触头', type: 'contactor_fault', contactMode: true, system: 'hvac', zone: '4C', from: 'Q21(U2/V2/W2)', to: 'U24/V24/W24', upstream: null, desc: 'KM24主触头：断路/虚接高阻致M24不转；短路/粘连致M24常转！' },
    { id: 'KM27_MAIN', label: 'KM27主触', name: '压缩机2-2接触器 KM27 主触头', type: 'contactor_fault', contactMode: true, system: 'hvac', zone: '4C', from: 'Q21(U2/V2/W2)', to: 'U27/V27/W27', upstream: null, desc: 'KM27主触头：断路/虚接高阻致压缩机2-2不启动；短路/粘连致停机仍带电运转！' },
    { id: 'KM28_MAIN', label: 'KM28主触', name: '预热2-1接触器 KM28 主触头', type: 'contactor_fault', contactMode: true, system: 'hvac', zone: '3C', from: 'Q23', to: 'U28(DR21)', upstream: null, desc: 'KM28主触头：断路/虚接高阻致DR21不加热；短路/粘连致干烧危险！' },
    { id: 'KM29_MAIN', label: 'KM29主触', name: '预热2-2接触器 KM29 主触头', type: 'contactor_fault', contactMode: true, system: 'hvac', zone: '3C', from: 'Q24', to: 'U29(DR22)', upstream: null, desc: 'KM29主触头：断路/虚接高阻致DR22不加热；短路/粘连致干烧危险！' },

    // ==================== 13. KA3 / KA4 线圈与全部 16 路辅助触头 (问题十) ====================
    { id: 'KA10_COIL', label: 'KA10线圈', name: 'I路驱动继电器 KA10 线圈故障', type: 'contactor_fault', faultProfile: 'coil', system: 'dc110', zone: '4A', from: '+191', to: '-111', upstream: null, desc: 'KA10线圈断路/烧毁：HL1指示灯亮橙色，I路主接触器KM1无法吸合！' },
    { id: 'KA20_COIL', label: 'KA20线圈', name: 'II路驱动继电器 KA20 线圈故障', type: 'contactor_fault', faultProfile: 'coil', system: 'dc110', zone: '4A', from: '+192', to: '-111', upstream: null, desc: 'KA20线圈断路/烧毁：HL2指示灯亮橙色，II路主接触器KM2无法吸合！' },
    { id: 'KM11_COIL', label: 'KM11线圈', name: '弱风1接触器 KM11 线圈故障', type: 'contactor_fault', faultProfile: 'coil', system: 'hvac', zone: '7C', from: '554', to: '-112', upstream: null, desc: 'KM11线圈断路/烧毁：HL3指示灯亮橙色，1号机组弱风无法启动！' },
    { id: 'KM12_COIL', label: 'KM12线圈', name: '强风1接触器 KM12 线圈故障', type: 'contactor_fault', faultProfile: 'coil', system: 'hvac', zone: '7C', from: '555', to: '-112', upstream: null, desc: 'KM12线圈断路/烧毁：HL3指示灯亮橙色，1号机组强风无法启动并闭锁冷凝风机/压机！' },
    { id: 'KM21_COIL', label: 'KM21线圈', name: '弱风2接触器 KM21 线圈故障', type: 'contactor_fault', faultProfile: 'coil', system: 'hvac', zone: '7C', from: '564', to: '-112', upstream: null, desc: 'KM21线圈断路/烧毁：HL3指示灯亮橙色，2号机组弱风无法启动！' },
    { id: 'KM22_COIL', label: 'KM22线圈', name: '强风2接触器 KM22 线圈故障', type: 'contactor_fault', faultProfile: 'coil', system: 'hvac', zone: '7C', from: '565', to: '-112', upstream: null, desc: 'KM22线圈断路/烧毁：HL3指示灯亮橙色，2号机组强风无法启动并闭锁冷凝风机/压机！' },
    { id: 'KA4_COIL', label: 'KA4线圈', name: '试验冷继电器 KA4 线圈断路', type: 'contactor_fault', faultProfile: 'coil', system: 'dc110', zone: '5A', from: '403', to: '-112', upstream: null, desc: 'KA4线圈断路：SA2切“试验冷”时KA4不吸合，所有试验冷硬接线支路均无电。' },
    { id: 'KA3_COIL', label: 'KA3线圈', name: '试验暖继电器 KA3 线圈断路', type: 'contactor_fault', faultProfile: 'coil', system: 'dc110', zone: '5A', from: '402', to: '-112', upstream: null, desc: 'KA3线圈断路：SA2切“试验暖”时KA3不吸合，所有试验暖硬接线支路均无电。' },
    { id: 'KA4_555', label: 'KA4-555', name: 'KA4辅助常开 (555 强风1)', type: 'contactor_fault', contactMode: true, system: 'dc110', zone: '5A', from: '400', to: '555(KM12)', upstream: null, desc: 'KA4常开触头(555 强风1)：断路/甩线或高阻(>150Ω)致试冷时机组1强风不起并连锁停冷凝/压机；粘连时异常送电！' },
    { id: 'KA4_565', label: 'KA4-565', name: 'KA4辅助常开 (565 强风2)', type: 'contactor_fault', contactMode: true, system: 'dc110', zone: '5A', from: '400', to: '565(KM22)', upstream: null, desc: 'KA4常开触头(565 强风2)：断路/甩线致试冷时机组2强风不起并连锁停M24/M26/M27。' },
    { id: 'KA4_556', label: 'KA4-556', name: 'KA4辅助常开 (556 冷凝风机1)', type: 'contactor_fault', contactMode: true, system: 'dc110', zone: '5A', from: '400', to: '556(KM14)', upstream: null, desc: 'KA4常开触头(556 冷凝风机1)：断路/甩线致试冷时M14停转并联锁闭锁压机1-1/1-2。' },
    { id: 'KA4_566', label: 'KA4-566', name: 'KA4辅助常开 (566 冷凝风机2)', type: 'contactor_fault', contactMode: true, system: 'dc110', zone: '5A', from: '400', to: '566(KM24)', upstream: null, desc: 'KA4常开触头(566 冷凝风机2)：断路/甩线致试冷时M24停转并联锁闭锁压机2-1/2-2。' },
    { id: 'KA4_187', label: 'KA4-187', name: 'KA4辅助常开 (187 制冷1-1)', type: 'contactor_fault', contactMode: true, system: 'dc110', zone: '5A', from: '405(Q41)', to: '187(KM16)', upstream: null, desc: 'KA4常开触头(187 制冷1-1)：断路/甩线致试冷时压缩机1-1不启动；短路/粘连致异常带电！' },
    { id: 'KA4_387', label: 'KA4-387', name: 'KA4辅助常开 (387 制冷2-1)', type: 'contactor_fault', contactMode: true, system: 'dc110', zone: '5A', from: '405(Q41)', to: '387(KM26)', upstream: null, desc: 'KA4常开触头(387 制冷2-1)：断路/甩线致试冷时压缩机2-1不启动；短路/粘连致异常带电！' },
    { id: 'KA4_287', label: 'KA4-287', name: 'KA4辅助常开 (287 制冷1-2)', type: 'contactor_fault', contactMode: true, system: 'dc110', zone: '5A', from: '406(Q42)', to: '287(KM17)', upstream: null, desc: 'KA4常开触头(287 制冷1-2)：断路/甩线致试冷时压缩机1-2不启动；短路/粘连致异常带电！' },
    { id: 'KA4_487', label: 'KA4-487', name: 'KA4辅助常开 (487 制冷2-2)', type: 'contactor_fault', contactMode: true, system: 'dc110', zone: '5A', from: '406(Q42)', to: '487(KM27)', upstream: null, desc: 'KA4常开触头(487 制冷2-2)：断路/甩线致试冷时压缩机2-2不启动；短路/粘连致异常带电！' },
    { id: 'KA3_554', label: 'KA3-554', name: 'KA3辅助常开 (554 弱风1)', type: 'contactor_fault', contactMode: true, system: 'dc110', zone: '5A', from: '404', to: '554(KM11)', upstream: null, desc: 'KA3常开触头(554 弱风1)：断路/甩线或高阻(>150Ω)致试暖时机组1弱风不起并闭锁预热1-1/1-2！' },
    { id: 'KA3_564', label: 'KA3-564', name: 'KA3辅助常开 (564 弱风2)', type: 'contactor_fault', contactMode: true, system: 'dc110', zone: '5A', from: '404', to: '564(KM21)', upstream: null, desc: 'KA3常开触头(564 弱风2)：断路/甩线致试暖时机组2弱风不起并闭锁预热2-1/2-2！' },
    { id: 'KA3_63', label: 'KA3-63', name: 'KA3辅助常开 (63 制暖1-1)', type: 'contactor_fault', contactMode: true, system: 'dc110', zone: '5A', from: '405(Q41)', to: '63(KM18)', upstream: null, desc: 'KA3常开触头(63 制暖1-1)：断路/甩线致试暖时DR11不加热。' },
    { id: 'KA3_67', label: 'KA3-67', name: 'KA3辅助常开 (67 制暖2-1)', type: 'contactor_fault', contactMode: true, system: 'dc110', zone: '5A', from: '405(Q41)', to: '67(KM28)', upstream: null, desc: 'KA3常开触头(67 制暖2-1)：断路/甩线致试暖时DR21不加热。' },
    { id: 'KA3_557', label: 'KA3-557', name: 'KA3辅助常开 (557 客室电热I)', type: 'contactor_fault', contactMode: true, system: 'dc110', zone: '5A', from: '405(Q41)', to: '557(KA8)', upstream: null, desc: 'KA3常开触头(557 客室电热I)：断路/甩线致试暖时客室电热I(KM8/DR15)不投入。' },
    { id: 'KA3_43', label: 'KA3-43', name: 'KA3辅助常开 (43 制暖1-2)', type: 'contactor_fault', contactMode: true, system: 'dc110', zone: '5A', from: '406(Q42)', to: '43(KM19)', upstream: null, desc: 'KA3常开触头(43 制暖1-2)：断路/甩线致试暖时DR12不加热。' },
    { id: 'KA3_45', label: 'KA3-45', name: 'KA3辅助常开 (45 制暖2-2)', type: 'contactor_fault', contactMode: true, system: 'dc110', zone: '5A', from: '406(Q42)', to: '45(KM29)', upstream: null, desc: 'KA3常开触头(45 制暖2-2)：断路/甩线致试暖时DR22不加热。' },
    { id: 'KA3_567', label: 'KA3-567', name: 'KA3辅助常开 (567 客室电热II)', type: 'contactor_fault', contactMode: true, system: 'dc110', zone: '5A', from: '406(Q42)', to: '567(KA9)', upstream: null, desc: 'KA3常开触头(567 客室电热II)：断路/甩线致试暖时客室电热II(KM9/DR16)不投入。' },

    // ==================== 14. 供电/驱动及PLC1上全部 KM / FR / FA / KA 辅助触头 (问题二、七) ====================
    { id: 'KM1_NC', label: 'KM1常闭', name: 'KM1常闭互锁触点 (541→+192)', type: 'contactor_fault', contactMode: true, system: 'dc110', zone: '4A', from: '541', to: '+192(KA20)', upstream: null, desc: 'KM1常闭互锁触点：断路/甩线阻断II路KA20/KM2吸合；粘连丧失I/II互锁保护！' },
    { id: 'KM2_AUX_FB', label: 'KM2辅(522)', name: 'KM2常开辅助反馈触点 (522)', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7B', from: 'KM2常开', to: 'PLC1-522', upstream: null, desc: 'KM2常开辅助反馈触点(522)：断路/虚接时PLC1收不到II路吸合信号；粘连时误报II路有电！' },
    { id: 'KA10_AUX', label: 'KA10常开', name: 'KA10辅助常开触点 (+111A→+151)', type: 'contactor_fault', contactMode: true, system: 'dc110', zone: '5B', from: '+111A', to: '+151(KM1)', upstream: null, desc: 'KA10常开触点：断路/虚接致KM1线圈无电不吸合；粘连致KM1强制带电！' },
    { id: 'KA20_AUX', label: 'KA20常开', name: 'KA20辅助常开触点 (+111A→+152)', type: 'contactor_fault', contactMode: true, system: 'dc110', zone: '5B', from: '+111A', to: '+152(KM2)', upstream: null, desc: 'KA20常开触点：断路/虚接致KM2线圈无电不吸合；粘连致KM2强制带电！' },

    // PLC1 左侧输入继电器辅助触点 (570~576)
    { id: 'KA15_AUX', label: 'KA15辅(570)', name: 'KA15逆变1正常辅助触点', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7B', from: '+24V', to: 'PLC1-570', upstream: null, desc: 'KA15常开触点：断路/虚接致PLC误报逆变1失常；粘连误报正常。' },
    { id: 'KA16_AUX', label: 'KA16辅(571)', name: 'KA16逆变2正常辅助触点', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7B', from: '+24V', to: 'PLC1-571', upstream: null, desc: 'KA16常开触点：断路/虚接致PLC误报逆变2失常；粘连误报正常。' },
    { id: 'KA17_AUX', label: 'KA17辅(572)', name: 'KA17充电机正常辅助触点', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7B', from: '+24V', to: 'PLC1-572', upstream: null, desc: 'KA17常开触点：断路/虚接致PLC误报充电机失常；粘连误报正常。' },
    { id: 'KA18_AUX', label: 'KA18辅(576)', name: 'KA18逆变减载辅助触点', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7B', from: '+24V', to: 'PLC1-576', upstream: null, desc: 'KA18常开触点：短路/粘连误报逆变器减载(576)。' },
    { id: 'KA25_AUX', label: 'KA25辅(573)', name: 'KA25逆变1故障辅助触点', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7B', from: '+24V', to: 'PLC1-573', upstream: null, desc: 'KA25常开触点：短路/粘连误报逆变1故障(573)；断路导致故障无法上传！' },
    { id: 'KA26_AUX', label: 'KA26辅(574)', name: 'KA26逆变2故障辅助触点', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7B', from: '+24V', to: 'PLC1-574', upstream: null, desc: 'KA26常开触点：短路/粘连误报逆变2故障(574)；断路导致故障无法上传！' },
    { id: 'KA27_AUX', label: 'KA27辅(575)', name: 'KA27充电机故障辅助触点', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7B', from: '+24V', to: 'PLC1-575', upstream: null, desc: 'KA27常开触点：短路/粘连误报充电机故障(575)；断路导致故障无法上传！' },

    // PLC1 梯形图 KM 互锁常开/常闭 & KA8/KA9
    { id: 'KM11_NC', label: 'KM11常闭', name: 'KM11常闭互锁 (555→KM12)', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7C', from: '555', to: 'KM12线圈', upstream: null, desc: '弱风1常闭互锁触点(555支路)：断路/高阻阻断强风KM12吸合；粘连丧失强/弱风互锁！' },
    { id: 'KM12_NC', label: 'KM12常闭', name: 'KM12常闭互锁 (554→KM11)', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7C', from: '554', to: 'KM11线圈', upstream: null, desc: '强风1常闭互锁触点(554/557支路)：断路/高阻阻断弱风KM11及电热I(KA8)；粘连丧失互锁！' },
    { id: 'KM12_NO', label: 'KM12常开', name: 'KM12常开联锁 (556→KM14)', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7C', from: '556', to: 'KM14线圈', upstream: null, desc: '强风1常开联锁触点：断路/高阻阻断冷凝风机KM14及压缩机1-1/1-2；粘连丧失联锁！' },
    { id: 'KM14_NO', label: 'KM14常开', name: 'KM14常开联锁 (187/287)', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7C', from: '187/287', to: 'KM16/KM17', upstream: null, desc: '冷凝风机14常开联锁触点：断路/高阻闭锁压缩机1-1/1-2；粘连丧失无散热保护！' },
    { id: 'KM14_NC', label: 'KM14常闭', name: 'KM14常闭互锁 (63/43)', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7C', from: '63/43', to: 'KM18/KM19', upstream: null, desc: '冷凝风机14常闭互锁触点：断路/高阻阻断预热器1-1/1-2；粘连允许制冷时误开预热！' },
    { id: 'KM11_NO', label: 'KM11常开', name: 'KM11常开联锁 (63/43)', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7C', from: '63/43', to: 'KM18/KM19', upstream: null, desc: '弱风1常开联锁触点：断路/高阻阻断预热1-1/1-2；粘连丧失无风干烧保护！' },
    { id: 'KM21_NC', label: 'KM21常闭', name: 'KM21常闭互锁 (565→KM22)', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7C', from: '565', to: 'KM22线圈', upstream: null, desc: '弱风2常闭互锁触点：断路/高阻阻断强风KM22吸合；粘连丧失强/弱风互锁！' },
    { id: 'KM22_NC', label: 'KM22常闭', name: 'KM22常闭互锁 (564→KM21)', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7C', from: '564', to: 'KM21线圈', upstream: null, desc: '强风2常闭互锁触点(564/567支路)：断路/高阻阻断弱风KM21及电热II(KA9)；粘连丧失互锁！' },
    { id: 'KM22_NO', label: 'KM22常开', name: 'KM22常开联锁 (566→KM24)', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7C', from: '566', to: 'KM24线圈', upstream: null, desc: '强风2常开联锁触点：断路/高阻阻断冷凝风机KM24及压缩机2-1/2-2；粘连丧失联锁！' },
    { id: 'KM24_NO', label: 'KM24常开', name: 'KM24常开联锁 (387/487)', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7C', from: '387/487', to: 'KM26/KM27', upstream: null, desc: '冷凝风机24常开联锁触点：断路/高阻闭锁压缩机2-1/2-2；粘连丧失无散热保护！' },
    { id: 'KM24_NC', label: 'KM24常闭', name: 'KM24常闭互锁 (67/45)', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7C', from: '67/45', to: 'KM28/KM29', upstream: null, desc: '冷凝风机24常闭互锁触点：断路/高阻阻断预热器2-1/2-2；粘连允许制冷时误开预热！' },
    { id: 'KM21_NO', label: 'KM21常开', name: 'KM21常开联锁 (67/45)', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7C', from: '67/45', to: 'KM28/KM29', upstream: null, desc: '弱风2常开联锁触点：断路/高阻阻断预热2-1/2-2；粘连丧失无风干烧保护！' },
    { id: 'KA8_AUX', label: 'KA8辅助', name: 'KA8客室电热I辅助常开触点', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7C', from: '+112', to: 'KM8线圈', upstream: null, desc: 'KA8辅助触点：断路/高阻致KM8无法吸合(电热I不工作)；粘连致KM8常吸合！' },
    { id: 'KA9_AUX', label: 'KA9辅助', name: 'KA9客室电热II辅助常开触点', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7C', from: '+112', to: 'KM9线圈', upstream: null, desc: 'KA9辅助触点：断路/高阻致KM9无法吸合(电热II不工作)；粘连致KM9常吸合！' },

    // PLC1 梯形图 FA 压缩机热继电器常闭触点
    { id: 'FA16_NC', label: 'FA16热继', name: '压缩机1-1热继电器 FA16', type: 'contactor_fault', contactMode: true, faultProfile: 'thermal_relay', system: 'plc', zone: '7C', from: 'FP11(189)', to: 'KM16/KA11', upstream: null, desc: 'FA16热保护器：支持过热、过流过载、三相电流不平衡、缺相保护及触点断路/虚接/短路故障，动作后切断KM16并触发KA11故障锁存！' },
    { id: 'FA17_NC', label: 'FA17热继', name: '压缩机1-2热继电器 FA17', type: 'contactor_fault', contactMode: true, faultProfile: 'thermal_relay', system: 'plc', zone: '7C', from: 'FP12(289)', to: 'KM17/KA12', upstream: null, desc: 'FA17热保护器：支持过热、过流过载、三相电流不平衡、缺相保护及触点断路/虚接/短路故障，动作后切断KM17并触发KA12故障锁存！' },
    { id: 'FA26_NC', label: 'FA26热继', name: '压缩机2-1热继电器 FA26', type: 'contactor_fault', contactMode: true, faultProfile: 'thermal_relay', system: 'plc', zone: '7C', from: 'FP21(389)', to: 'KM26/KA21', upstream: null, desc: 'FA26热保护器：支持过热、过流过载、三相电流不平衡、缺相保护及触点断路/虚接/短路故障，动作后切断KM26并触发KA21故障锁存！' },
    { id: 'FA27_NC', label: 'FA27热继', name: '压缩机2-2热继电器 FA27', type: 'contactor_fault', contactMode: true, faultProfile: 'thermal_relay', system: 'plc', zone: '7C', from: 'FP22(489)', to: 'KM27/KA22', upstream: null, desc: 'FA27热保护器：支持过热、过流过载、三相电流不平衡、缺相保护及触点断路/虚接/短路故障，动作后切断KM27并触发KA22故障锁存！' },

    // PLC1 梯形图 KA11~KA24 故障锁存辅助触点
    { id: 'KA11_AUX', label: 'KA11辅', name: 'KA11制冷1-1故障锁存辅助触点', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7C', from: '187支路', to: 'KM16/526', upstream: null, desc: 'KA11辅助触点：断路/高阻切断制冷1-1；短路/粘连误锁存制冷1-1故障并报526！' },
    { id: 'KA12_AUX', label: 'KA12辅', name: 'KA12制冷1-2故障锁存辅助触点', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7C', from: '287支路', to: 'KM17/527', upstream: null, desc: 'KA12辅助触点：断路/高阻切断制冷1-2；短路/粘连误锁存制冷1-2故障并报527！' },
    { id: 'KA13_AUX', label: 'KA13辅', name: 'KA13制暖1-1故障锁存辅助触点', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7C', from: '63支路', to: 'KM18/526', upstream: null, desc: 'KA13辅助触点：断路/高阻切断预热1-1；短路/粘连误锁存故障！' },
    { id: 'KA14_AUX', label: 'KA14辅', name: 'KA14制暖1-2故障锁存辅助触点', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7C', from: '43支路', to: 'KM19/527', upstream: null, desc: 'KA14辅助触点：断路/高阻切断预热1-2；短路/粘连误锁存故障！' },
    { id: 'KA21_AUX', label: 'KA21辅', name: 'KA21制冷2-1故障锁存辅助触点', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7C', from: '387支路', to: 'KM26/528', upstream: null, desc: 'KA21辅助触点：断路/高阻切断制冷2-1；短路/粘连误锁存制冷2-1故障并报528！' },
    { id: 'KA22_AUX', label: 'KA22辅', name: 'KA22制冷2-2故障锁存辅助触点', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7C', from: '487支路', to: 'KM27/529', upstream: null, desc: 'KA22辅助触点：断路/高阻切断制冷2-2；短路/粘连误锁存制冷2-2故障并报529！' },
    { id: 'KA23_AUX', label: 'KA23辅', name: 'KA23制暖2-1故障锁存辅助触点', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7C', from: '67支路', to: 'KM28/528', upstream: null, desc: 'KA23辅助触点：断路/高阻切断预热2-1；短路/粘连误锁存故障！' },
    { id: 'KA24_AUX', label: 'KA24辅', name: 'KA24制暖2-2故障锁存辅助触点', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7C', from: '45支路', to: 'KM29/529', upstream: null, desc: 'KA24辅助触点：断路/高阻切断预热2-2；短路/粘连误锁存故障！' },

    // PLC1 右下角 KM16~KM29 运行反馈辅助常开触点 (500~507)
    { id: 'KM18_AUX', label: 'KM18辅(500)', name: 'KM18制暖1-1运行反馈辅助触点', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7D', from: '+24V', to: 'PLC1-500', upstream: null, desc: 'KM18常开反馈触点(500)：断路/高阻致PLC收不到制暖1-1运行信号；粘连致停机误报运行！' },
    { id: 'KM19_AUX', label: 'KM19辅(501)', name: 'KM19制暖1-2运行反馈辅助触点', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7D', from: '+24V', to: 'PLC1-501', upstream: null, desc: 'KM19常开反馈触点(501)：断路/高阻致运行信号丢失；粘连致停机误报运行！' },
    { id: 'KM28_AUX', label: 'KM28辅(502)', name: 'KM28制暖2-1运行反馈辅助触点', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7D', from: '+24V', to: 'PLC1-502', upstream: null, desc: 'KM28常开反馈触点(502)：断路/高阻致运行信号丢失；粘连致停机误报运行！' },
    { id: 'KM29_AUX', label: 'KM29辅(503)', name: 'KM29制暖2-2运行反馈辅助触点', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7D', from: '+24V', to: 'PLC1-503', upstream: null, desc: 'KM29常开反馈触点(503)：断路/高阻致运行信号丢失；粘连致停机误报运行！' },
    { id: 'KM16_AUX', label: 'KM16辅(504)', name: 'KM16制冷1-1运行反馈辅助触点', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7D', from: '+24V', to: 'PLC1-504', upstream: null, desc: 'KM16常开反馈触点(504)：断路/高阻致PLC收不到制冷1-1运行信号；粘连致停机误报运行！' },
    { id: 'KM17_AUX', label: 'KM17辅(505)', name: 'KM17制冷1-2运行反馈辅助触点', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7D', from: '+24V', to: 'PLC1-505', upstream: null, desc: 'KM17常开反馈触点(505)：断路/高阻致运行信号丢失；粘连致停机误报运行！' },
    { id: 'KM26_AUX', label: 'KM26辅(506)', name: 'KM26制冷2-1运行反馈辅助触点', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7D', from: '+24V', to: 'PLC1-506', upstream: null, desc: 'KM26常开反馈触点(506)：断路/高阻致运行信号丢失；粘连致停机误报运行！' },
    { id: 'KM27_AUX', label: 'KM27辅(507)', name: 'KM27制冷2-2运行反馈辅助触点', type: 'contactor_fault', contactMode: true, system: 'plc', zone: '7D', from: '+24V', to: 'PLC1-507', upstream: null, desc: 'KM27常开反馈触点(507)：断路/高阻致运行信号丢失；粘连致停机误报运行！' }
  ];

  /**
   * 断路器与熔断器默认配置
   */
  var BREAKERS = {
    Q1: { label: 'Q1', name: 'I路DC600V主断路器', rating: '250A', closed: true, tripped: false, zone: '2A' },
    Q2: { label: 'Q2', name: 'II路DC600V主断路器', rating: '250A', closed: true, tripped: false, zone: '2A' },
    Q3: { label: 'Q3', name: '车下电源箱总开关', rating: '40A', closed: true, tripped: false, zone: '2B' },
    Q4: { label: 'Q4', name: '空调控制开关', rating: '3A', closed: true, tripped: false, zone: '5A' },
    Q5: { label: 'Q5', name: '排风机PFJ空开', rating: '4A', closed: true, tripped: false, zone: '2D' },
    Q6: { label: 'Q6', name: '电开水炉空开', rating: '16A', closed: true, tripped: false, zone: '2D' },
    Q8: { label: 'Q8', name: '交流插座空开', rating: '10A', closed: true, tripped: false, zone: '2D' },
    Q9: { label: 'Q9', name: '半夜灯空开', rating: '16A', closed: true, tripped: false, zone: '2E' },
    Q10: { label: 'Q10', name: '终夜灯空开', rating: '10A', closed: true, tripped: false, zone: '2E' },
    Q11: { label: 'Q11', name: '机组1总空开', rating: 'D40A', closed: true, tripped: false, zone: '4B' },
    Q13: { label: 'Q13', name: '预热器1-1空开', rating: '6A', closed: true, tripped: false, zone: '3B' },
    Q14: { label: 'Q14', name: '预热器1-2空开', rating: '6A', closed: true, tripped: false, zone: '3B' },
    Q15: { label: 'Q15', name: '客室电热I空开', rating: '32A', closed: true, tripped: false, zone: '2B' },
    Q16: { label: 'Q16', name: '客室电热II空开', rating: '32A', closed: true, tripped: false, zone: '3B' },
    Q17: { label: 'Q17', name: '集便伴热1空开', rating: '16A', closed: true, tripped: false, zone: '2D' },
    Q18: { label: 'Q18', name: '供电请求开关', rating: '3A', closed: true, tripped: false, zone: '4A' },
    Q19: { label: 'Q19', name: '控制电源总开关', rating: '16A', closed: true, tripped: false, zone: '2E' },
    Q20: { label: 'Q20', name: 'DC110V总负开关', rating: '50A', closed: true, tripped: false, zone: '1E' },
    Q21: { label: 'Q21', name: '机组2总空开', rating: 'D40A', closed: true, tripped: false, zone: '4C' },
    Q22: { label: 'Q22', name: '集便伴热2空开', rating: '16A', closed: true, tripped: false, zone: '2D' },
    Q23: { label: 'Q23', name: '预热器2-1空开', rating: '6A', closed: true, tripped: false, zone: '3C' },
    Q24: { label: 'Q24', name: '预热器2-2空开', rating: '6A', closed: true, tripped: false, zone: '3C' },
    Q30: { label: 'Q30', name: '蓄电池总正开关', rating: '40A', closed: true, tripped: false, zone: '1E' },
    Q35: { label: 'Q35', name: '逆变器控制开关', rating: '6A', closed: true, tripped: false, zone: '2E' },
    Q36: { label: 'Q36', name: '充电机控制开关', rating: '6A', closed: true, tripped: false, zone: '2E' },
    Q37: { label: 'Q37', name: '开水炉控制开关', rating: '3A', closed: true, tripped: false, zone: '3E' },
    Q29: { label: 'Q29', name: 'TCKZ/集便控制', rating: '10A', closed: true, tripped: false, zone: '3E' },
    Q31: { label: 'Q31', name: '应急灯开关', rating: '6A', closed: true, tripped: false, zone: '5E' },
    Q32: { label: 'Q32', name: '洗脸室灯开关', rating: '3A', closed: true, tripped: false, zone: '4E' },
    Q43: { label: 'Q43', name: '检修灯开关', rating: '3A', closed: true, tripped: false, zone: '5E' },
    Q45: { label: 'Q45', name: '厕所无人显示', rating: '3A', closed: true, tripped: false, zone: '2E' },
    Q12: { label: 'Q12', name: '侧灯电源开关', rating: '2A', closed: true, tripped: false, zone: '7E' },
    Q38: { label: 'Q38', name: '单相逆变器开关', rating: '25A', closed: true, tripped: false, zone: '3E' },
    Q41: { label: 'Q41', name: '试验半工况1', rating: '3A', closed: true, tripped: false, zone: '5B' },
    Q42: { label: 'Q42', name: '试验半工况2', rating: '3A', closed: true, tripped: false, zone: '5B' },
    Q44: { label: 'Q44', name: '应急供电开关(常分)', rating: '40A', closed: false, tripped: false, zone: '1E' },
    Q89: { label: 'Q89', name: '视频监控开关', rating: '3A', closed: true, tripped: false, zone: '3E' },
    Q55: { label: 'Q55', name: '无线局域网控制开关', rating: '1A', closed: true, tripped: false, zone: '3E' },
    FU1: { label: 'FU1', name: '电热I熔断器', rating: '32A', closed: true, tripped: false, zone: '2B' },
    FU2: { label: 'FU2', name: '电热II熔断器', rating: '32A', closed: true, tripped: false, zone: '3B' },
    FU11: { label: 'FU11', name: 'DY2尾灯48V输出保险', rating: '3A', closed: true, tripped: false, zone: '6E' },
    FU12: { label: 'FU12', name: 'ZWY轴温仪保险', rating: '1A', closed: true, tripped: false, zone: '4E' },
    FU13: { label: 'FU13', name: '防滑器正极保险', rating: '3A', closed: true, tripped: false, zone: '5E' },
    FU14: { label: 'FU14', name: '防滑器负极保险', rating: '3A', closed: true, tripped: false, zone: '5E' },
    FU15: { label: 'FU15', name: 'DY2尾灯48V保险', rating: '3A', closed: true, tripped: false, zone: '6E' },
    FU16: { label: 'FU16', name: 'DY1电源熔断器', rating: '5A', closed: true, tripped: false, zone: '5B' },
    FU18: { label: 'FU18', name: '母线熔断报警', rating: '1A', closed: true, tripped: false, zone: '4E' },
    FU24: { label: 'FU24', name: 'DY3列尾48V保险', rating: '3A', closed: true, tripped: false, zone: '6E' },
    FU25: { label: 'FU25', name: 'DY3列尾48V输出保险', rating: '3A', closed: true, tripped: false, zone: '6E' }
  };

  /**
   * 旋转开关触点通断表 (按原图纸 4D-5D 表格)
   */
  var SA1_POSITIONS = [
    { id: 'auto', label: '自动 (45°L)', contacts: { '3-4': true, '1-2': false, '7-8': false, '5-6': true, '9-10': true } },
    { id: 'stop1', label: '停止 (0°)', contacts: { '3-4': false, '1-2': false, '7-8': false, '5-6': false, '9-10': false } },
    { id: 'test1', label: '试验I路 (45°R)', contacts: { '3-4': false, '1-2': true, '5-6': false, '7-8': false, '9-10': false } },
    { id: 'stop2', label: '停止 (90°)', contacts: { '3-4': false, '1-2': false, '7-8': false, '5-6': false, '9-10': false } },
    { id: 'test2', label: '试验II路 (135°)', contacts: { '3-4': false, '1-2': false, '5-6': false, '7-8': true, '9-10': false } }
  ];

  var SA2_POSITIONS = [
    { id: 'test_heat', label: '试验暖 (-45°)', contacts: { '1-2': false, '3-4': false, '5-6': false, '7-8': true, '9-10': false, '11-12': true } },
    { id: 'stop', label: '停止 (0°)', contacts: { '1-2': false, '3-4': false, '5-6': false, '7-8': false, '9-10': false, '11-12': false } },
    { id: 'auto', label: '自动 (+45°)', contacts: { '1-2': false, '3-4': true, '5-6': true, '7-8': false, '9-10': false, '11-12': false } },
    { id: 'test_cool', label: '试验冷 (+90°)', contacts: { '1-2': true, '3-4': false, '5-6': false, '7-8': false, '9-10': true, '11-12': false } }
  ];

  var SA3_POSITIONS = [
    { id: 'line1', label: '网线 I路 (30°)', contacts: { '1-2': true, '3-4': true, '5-6': false, '7-8': false } },
    { id: 'line2', label: '网线 II路 (30°)', contacts: { '1-2': false, '3-4': false, '5-6': true, '7-8': true } }
  ];

  var SA4_POSITIONS = [
    { id: 'off', label: '停止 (0°)', half: false, full: false, emerg: false, contacts: { '1-2': false, '3-4': false, '5-6': false } },
    { id: 'half', label: '半灯 (45°)', half: false, full: true, emerg: true, contacts: { '1-2': false, '3-4': true, '5-6': true } },
    { id: 'full', label: '全灯 (90°)', half: true, full: true, emerg: true, contacts: { '1-2': true, '3-4': true, '5-6': true } }
  ];

  /**
   * 10个一键典型故障预设场景
   */
  var PRESETS = [
    {
      id: 'normal',
      name: '正常运行 (无故障)',
      badge: '正常',
      tagClass: 'ok',
      desc: 'I路DC600V自动供电，逆变器NBQ1/NBQ2正常，空调自动制冷，各相电压220V对称，零线电位≈0V。',
      faults: {},
      controls: { sa1: 'auto', sa2: 'auto', sa4: 'full', indoorTemp: 28, setTemp: 24, loadU: 1800, loadV: 600, loadW: 1100 }
    },
    {
      id: 'open_N3',
      name: '甩交流总零线 N3 (最典型)',
      badge: '高危',
      tagClass: 'danger',
      desc: '隔离变压器输出侧总零线 N3 断开！三相单相负载失去固定中性点，发生严重中性点漂移：轻载V相飙升>290V面临烧毁，重载U相跌至<170V无法工作。',
      faults: { N3: { type: 'open' } },
      controls: { sa1: 'auto', sa2: 'auto', loadU: 2200, loadV: 350, loadW: 1100 }
    },
    {
      id: 'highr_N3',
      name: '交流总零线 N3 虚接 (100Ω)',
      badge: '警告',
      tagClass: 'warn',
      desc: 'N3端子松动氧化产生100Ω接触电阻，引起中度中性点漂移、电压波动及端子异常发热打火风险。',
      faults: { N3: { type: 'high_r', resistance: 100 } },
      controls: { sa1: 'auto', sa2: 'auto', loadU: 2200, loadV: 350, loadW: 1100 }
    },
    {
      id: 'open_N7',
      name: '甩单路排风机零线 N7',
      badge: '危险',
      tagClass: 'warn',
      desc: '仅排风机PFJ支路零线断开：排风机停转，但其N7零线端子经电机绕组带220V危险电压，其他支路仍维持220V正常。',
      faults: { N7: { type: 'open' } },
      controls: { sa1: 'auto', sa2: 'auto' }
    },
    {
      id: 'open_neg111',
      name: '甩 DC110V 控制总负线 -111',
      badge: '高危',
      tagClass: 'danger',
      desc: '全柜控制负线 -111 断开：KM1/KM2/KM3失电释放，DC600V主电切断，DY1失电致PLC离线，柜面指示灯全灭，转蓄电池维持应急照明。',
      faults: { '-111': { type: 'open' } },
      controls: { sa1: 'auto', sa2: 'auto' }
    },
    {
      id: 'open_neg112',
      name: '甩空调控制负线 -112',
      badge: '故障',
      tagClass: 'warn',
      desc: 'Q4下游空调控制负线 -112 断开：KA3/KA4与KM11~KM29全部无法吸合，空调停机，但主供电、充电机与客室照明不受影响。',
      faults: { '-112': { type: 'open' } },
      controls: { sa1: 'auto', sa2: 'auto' }
    },
    {
      id: 'open_U16',
      name: '压缩机1-1 缺相 (甩 U16)',
      badge: '故障',
      tagClass: 'danger',
      desc: '机组1压缩机M16的U相断开，电机缺相运行，电流升至~1.73倍额定值，热继电器FA16过载跳闸并向PLC1报警。',
      faults: { U16: { type: 'open' } },
      controls: { sa1: 'auto', sa2: 'auto', indoorTemp: 29, setTemp: 24 }
    },
    {
      id: 'open_neg24',
      name: '甩 PLC 电源负线 -24V',
      badge: '故障',
      tagClass: 'warn',
      desc: 'DY1输出的 -24V 断开：PLC1/PLC2与触摸屏黑屏离线，自动空调失效；此时可将 SA2 切至"试验冷"由 KA4 硬接线应急启动。',
      faults: { '-24V': { type: 'open' } },
      controls: { sa1: 'auto', sa2: 'auto' }
    },
    {
      id: 'ground_600',
      name: 'DC600V 母线正极接地',
      badge: '高危',
      tagClass: 'danger',
      desc: 'DC600V正母线 +600 对车体接地：JK11/JK12及JK8/JYJC检测到对地电压偏移与漏电流，HL5绝缘故障红灯点亮。',
      faults: { '+600': { type: 'ground' } },
      controls: { sa1: 'auto', sa2: 'auto' }
    },
    {
      id: 'open_pt100',
      name: '甩 PT100 温度传感器线',
      badge: '故障',
      tagClass: 'warn',
      desc: '车内温度传感器ST的WA/TE接线断开，PLC1测温值异常超限，自动空调逻辑失效并报传感器故障。',
      faults: { PT100_WA: { type: 'open' } },
      controls: { sa1: 'auto', sa2: 'auto' }
    },
    {
      id: 'open_198A',
      name: '甩供电允许线 198A',
      badge: '故障',
      tagClass: 'warn',
      desc: '列车干线198供电允许信号中断，KM3继电器不吸合，主供电允许链丢失。',
      faults: { '198A': { type: 'open' } },
      controls: { sa1: 'auto', sa2: 'auto' }
    },
    {
      id: 'short_U212',
      name: '交流插座火线 U212 短路',
      badge: '跳闸',
      tagClass: 'danger',
      desc: '交流插座火线U212短路对零线/地，触发上游空开 Q8(10A) 自动跳闸保护，插座失电。',
      faults: { U212: { type: 'short' } },
      controls: { sa1: 'auto', sa2: 'auto' }
    },
    {
      id: 'hvac_leak1',
      name: '空调系统1冷媒泄漏 (LP1保护)',
      badge: '制冷',
      tagClass: 'warn',
      desc: '系统1缺氟致低压跌至 0.14MPa（KLD-29 LP保护: 0.19±0.05MPa断开），触发 LP1(FP11) 断开切断压缩机1-1，风机正常吹自然风。',
      faults: { HVAC_LP1_LEAK: { type: 'open' } },
      controls: { sa1: 'auto', sa2: 'auto', indoorTemp: 29, setTemp: 24 }
    },
    {
      id: 'hvac_cond_fault',
      name: '冷凝风机故障 FR14 (联锁停压缩机)',
      badge: '联锁',
      tagClass: 'danger',
      desc: 'FR14 过载断开切断 KM14，按图纸8C联锁直接闭锁两台压缩机并报530冷凝故障。',
      faults: { FR14_NC: { type: 'open' } },
      controls: { sa1: 'auto', sa2: 'auto', indoorTemp: 29, setTemp: 24 }
    },
    {
      id: 'hvac_ft13_heat',
      name: '制暖预热器1-1超温保护 FT13',
      badge: '制暖',
      tagClass: 'warn',
      desc: '制暖工况下 FT13 超温断开，切断 63→64→KM18，预热器 DR11 停止加热。',
      faults: { HVAC_FT13_OT: { type: 'open' } },
      controls: { sa1: 'auto', sa2: 'auto', indoorTemp: 15, setTemp: 22 }
    },
    {
      id: 'env_hot_49',
      name: '极端高温 49℃ (双空调顶高压保护 HP)',
      badge: '高温',
      tagClass: 'danger',
      desc: '车外高温 49℃ 致两台车顶空调冷凝器散热恶化，高压升至 ≥2.9±0.1MPa，自动触发 HP1~HP4 高压保护停机。',
      faults: {},
      controls: { sa1: 'auto', sa2: 'auto', indoorTemp: 32, setTemp: 24, ambientTemp: 49 }
    },
    {
      id: 'env_cold_n25',
      name: '极端严寒 -25℃ (双空调顶低压保护 LP)',
      badge: '严寒',
      tagClass: 'warn',
      desc: '车外严寒 -25℃ 致两台车顶空调冷媒平衡压力跌至 ≤0.19±0.05MPa，强开试冷时自动触发 LP1~LP4 低压保护闭锁压缩机。',
      faults: {},
      controls: { sa1: 'auto', sa2: 'test_cool', indoorTemp: 20, setTemp: 24, ambientTemp: -25 }
    },
    {
      id: 'dr15_insul_heat',
      name: '客室电热I加热片绝缘不良 (HL5红灯·断Q15排查)',
      badge: '漏电',
      tagClass: 'danger',
      desc: 'DR15 客室电热I（LT DC600V 225W）加热片绝缘下降至 ~0.02MΩ，投入制暖(KM8闭合)触发 JYJC>100mA 报警与 HL5 红灯；断开 Q15 即可隔离消除 HL5！',
      faults: { DR15_INSUL: { type: 'open' } },
      controls: { sa1: 'auto', sa2: 'auto', indoorTemp: 14, setTemp: 22 }
    },
    {
      id: 'dr15_open_heat',
      name: '客室电热I加热片烧坏/Tf150℃熔断 (不热)',
      badge: '电热',
      tagClass: 'warn',
      desc: 'DR15 客室电热I（LT DC600V 225W）加热片烧断或 Tf 150℃ 热熔断器动作，制暖时 DR15 不发热且电流归零。',
      faults: { DR15_OPEN: { type: 'open' } },
      controls: { sa1: 'auto', sa2: 'auto', indoorTemp: 14, setTemp: 22 }
    },
    {
      id: 'hvac_filter_half',
      name: '干燥过滤器1半堵塞 (高压略升·低压偏低)',
      badge: '半堵',
      tagClass: 'warn',
      desc: '干燥过滤器1半堵塞：前后温差增大/结露，高压略升、低压偏低但未立即触发 LP1 停机，制冷量下降。',
      faults: { HVAC_FILTER1_CLOG: { type: 'half_clog' } },
      controls: { sa1: 'auto', sa2: 'auto', indoorTemp: 29, setTemp: 24 }
    },
    {
      id: 'hvac_overcharge',
      name: '系统1制冷剂加多 (高压·电流双升高)',
      badge: '过量',
      tagClass: 'warn',
      desc: '制冷剂充注过量导致系统1高压与压缩机电流均显著上升，高温环境下易触发 HP1 保护。',
      faults: { HVAC_LP1_LEAK: { type: 'overcharge' } },
      controls: { sa1: 'auto', sa2: 'auto', indoorTemp: 29, setTemp: 24 }
    },
    {
      id: 'hvac_cond_rev',
      name: '1号机组冷凝风机反转 (热风回流跳HP)',
      badge: '反转',
      tagClass: 'danger',
      desc: '冷凝风机 M14 反转导致热风回流散热失效，高压与电流飙升，触发 HP1/HP2 高压保护停机。',
      faults: { HVAC_COND_REV1: { type: 'open' } },
      controls: { sa1: 'auto', sa2: 'auto', indoorTemp: 29, setTemp: 24 }
    }
  ];

  // 15 个测量采样熔断器 (与 BREAKERS 49 项合计 64 项，按电压等级分类展示)
  var FUSE_SWITCH_META = {
    FU5:  { wireId: 'FU5_FUSE',  rating: '1A', name: 'I路正极电压测量熔断器 FU5' },
    FU7:  { wireId: 'FU7_FUSE',  rating: '1A', name: 'I路负极电压测量熔断器 FU7' },
    FU35: { wireId: 'FU35_FUSE', rating: '1A', name: 'I路对地正极测量熔断器 FU35' },
    FU37: { wireId: 'FU37_FUSE', rating: '1A', name: 'I路对地PE测量熔断器 FU37' },
    FU6:  { wireId: 'FU6_FUSE',  rating: '1A', name: 'II路正极电压测量熔断器 FU6' },
    FU8:  { wireId: 'FU8_FUSE',  rating: '1A', name: 'II路负极电压测量熔断器 FU8' },
    FU36: { wireId: 'FU36_FUSE', rating: '1A', name: 'II路对地正极测量熔断器 FU36' },
    FU38: { wireId: 'FU38_FUSE', rating: '1A', name: 'II路对地PE测量熔断器 FU38' },
    FU20: { wireId: 'FU20_FUSE', rating: '1A', name: '逆变器1 U相测量保险 FU20' },
    FU21: { wireId: 'FU21_FUSE', rating: '1A', name: '逆变器1 W相测量保险 FU21' },
    FU22: { wireId: 'FU22_FUSE', rating: '1A', name: '逆变器2 U相测量保险 FU22' },
    FU23: { wireId: 'FU23_FUSE', rating: '1A', name: '逆变器2 W相测量保险 FU23' },
    FU9:  { wireId: 'FU9_FUSE',  rating: '1A', name: 'DC110V母线电压采样熔断器 FU9' },
    FU10: { wireId: 'FU10_FUSE', rating: '1A', name: '蓄电池电压采样熔断器 FU10' },
    FU41: { wireId: 'FU41_FUSE', rating: '1A', name: 'DC110V正对地采样熔断器 FU41' }
  };

  // 按电压等级严格排序 (DC600V → AC380V → AC220V → DC110V控制 → DC110V负载 → DC48V → DC24V/DC12V)
  var BREAKER_GROUPS = [
    { id: 'dc600',      label: 'DC600V',        chip: '600V',   sub: '主供电与客室电热',         color: '#ef4444', items: ['Q1', 'Q2', 'Q3', 'Q15', 'Q16', 'FU1', 'FU2', 'FU5', 'FU7', 'FU35', 'FU37', 'FU6', 'FU8', 'FU36', 'FU38'] },
    { id: 'ac380',      label: 'AC380V',        chip: '380V',   sub: '空调·开水炉·伴热',         color: '#facc15', items: ['Q11', 'Q13', 'Q14', 'Q21', 'Q23', 'Q24', 'Q6', 'Q17', 'Q22', 'FU20', 'FU21', 'FU22', 'FU23'] },
    { id: 'ac220',      label: 'AC220V',        chip: '220V',   sub: '插座与排风机',             color: '#38bdf8', items: ['Q8', 'Q5'] },
    { id: 'dc110_ctrl', label: 'DC110V 控制',   chip: '110V控', sub: '总开关·控制·采样',         color: '#fb923c', items: ['Q30', 'Q20', 'Q44', 'Q19', 'Q18', 'Q4', 'Q41', 'Q42', 'FU9', 'FU10', 'FU41'] },
    { id: 'dc110_load', label: 'DC110V 负载',   chip: '110V载', sub: '全车照明与辅机',           color: '#f59e0b', items: ['Q36', 'Q35', 'Q9', 'Q10', 'Q45', 'Q37', 'Q38', 'Q29', 'Q89', 'Q55', 'Q32', 'Q31', 'Q43', 'Q12', 'FU12', 'FU18', 'FU13', 'FU14'] },
    { id: 'dc48',       label: 'DC48V',         chip: '48V',    sub: '尾灯DY2·列尾DY3',          color: '#22c55e', items: ['FU15', 'FU11', 'FU24', 'FU25'] },
    { id: 'dc24_12',    label: 'DC24V / DC12V', chip: '24·12V', sub: 'DY1电源(供PLC与±12V)',     color: '#a78bfa', items: ['FU16'], note: 'DC24V/±12V 均由 DY1 经 FU16(5A) 统一供电，二级侧无独立空开' }
  ];

  TKDG.data = {
    META: {
      model: 'TKDG-1T2-29(硬座)',
      carType: 'YZ25G 351415',
      docNo: 'KDQZHG-0010-0002-0030',
      maker: '中车成都机车车辆有限公司 / 四川凯斯电气有限公司',
      date: '2021.02.26'
    },
    WIRE_CATEGORIES: WIRE_CATEGORIES,
    WIRES: WIRES,
    WIRE_MAP: WIRES.reduce(function (m, w) { m[w.id] = w; return m; }, {}),
    BREAKERS: BREAKERS,
    FUSE_SWITCH_META: FUSE_SWITCH_META,
    BREAKER_GROUPS: BREAKER_GROUPS,
    SA1_POSITIONS: SA1_POSITIONS,
    SA2_POSITIONS: SA2_POSITIONS,
    SA3_POSITIONS: SA3_POSITIONS,
    SA4_POSITIONS: SA4_POSITIONS,
    PRESETS: PRESETS
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TKDG.data;
  }
})(typeof window !== 'undefined' ? window : globalThis);
