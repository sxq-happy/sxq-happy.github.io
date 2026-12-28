/**
 * TKDG-1T2-29(硬座) — 1:1 原版 CAD 原理图动态叠加坐标数据 (全图纸精确校准版 v3)
 * 坐标系: 与 TKDG-1T2-29-351415.pdf 顶层视图一致 (1190 x 841 pt)
 * 特点:
 *  - 全图每一根动态导线、每一个断路器/熔断器热区、每一台电机/预热器与全车负载箱均按 PDF 矢量坐标精确校准 (±0.5pt)
 *  - 断路器/熔断器使用透明细框 + 角落小圆点 LED（零文字遮挡，不误触发悬停圆点放大）
 *  - 所有 Row E 负载箱、AC220V 负载、空调机组1/2 电机与预热器均可实时变色并点击设故障
 * 离线兼容: window.TKDG.cadData
 */
(function (root) {
  'use strict';

  var TKDG = (root.TKDG = root.TKDG || {});

  var CAD_VIEWBOX = {
    w: 1190,
    h: 841,
    full: '32 10 1126 820'
  };

  // 各电压等级标签页在原版 CAD 上的精确视口裁剪 (无遮罩，全文字清晰可见)
  var CAD_REGIONS = {
    overview: {
      title: '1:1 原版 CAD 电气原理图 — 全柜动态仿真',
      vb: '32 10 1126 820',
      highlights: []
    },
    dc600: {
      title: 'DC600V 主供电、客室电热(DR15/DR16)与绝缘监测 (原图 1A–3C)',
      vb: '55 28 430 320',
      highlights: []
    },
    ac380: {
      title: 'AC380V 三相动力回路 — 逆变器 / 空调1·2机组 (原图 1B–5D)',
      vb: '85 162 595 315',
      highlights: []
    },
    ac_neutral: {
      title: 'AC220V 三相四线零线网、排风机、开水炉与伴热 (原图 1C–3D)',
      vb: '110 278 215 320',
      highlights: []
    },
    dc110_ctrl: {
      title: 'DC110V 控制、SA1/SA2 切换、互锁与 HL1–HL6 (原图 3A–6D)',
      vb: '452 44 420 510',
      highlights: []
    },
    dc110_load: {
      title: 'DC110V 母线分段与全车负载配电 (原图 Row E: 1E–8E)',
      vb: '42 580 1085 190',
      highlights: []
    },
    dc48: {
      title: 'DC48V 尾灯电源(DY2) 与列尾电源(DY3) (原图 5E–8E)',
      vb: '725 580 205 94',
      highlights: []
    },
    dc24: {
      title: 'DC24V 电源模块(DY1) 与 PLC1 / PLC2 逻辑控制 (原图 3B–8D)',
      vb: '340 120 795 440',
      highlights: []
    },
    dc12: {
      title: 'DC12V (±12V) 传感器电源与霍尔采样组 (DY1 / JK1~JK14)',
      vb: '220 40 500 355',
      highlights: []
    }
  };

  // Helper: 生成竖向三相动态支路
  function add3PhaseVert(list, xs, y0s, y1, id, branch, width, idsOverride) {
    var phases = ['u', 'v', 'w'];
    for (var i = 0; i < 3; i++) {
      var wid = idsOverride ? idsOverride[i] : id;
      var y0 = Array.isArray(y0s) ? y0s[i] : y0s;
      var yEnd = Array.isArray(y1) ? y1[i] : y1;
      list.push({
        id: wid,
        phase: phases[i],
        branch: branch,
        regions: ['overview', 'ac380'],
        pts: [[xs[i], y0], [xs[i], yEnd]],
        width: width || 1.15
      });
    }
  }

  // 可点击实时动态导线 (精确对齐原版 CAD PDF 矢量坐标)
  var CAD_WIRES = [
    // ==================== DC600V 主供电 (1A-3B) ====================
    { id: '+601', regions: ['overview', 'dc600'], pts: [[115.6, 68.5], [199.2, 68.5]], width: 1.5 },
    { id: '+601', regions: ['overview', 'dc600'], pts: [[208.0, 68.5], [236.1, 68.5]], width: 1.5 },
    { id: '-601', regions: ['overview', 'dc600'], pts: [[105.0, 81.2], [199.1, 81.2]], width: 1.5 },
    { id: '-601', regions: ['overview', 'dc600'], pts: [[208.1, 81.2], [224.7, 81.2]], width: 1.5 },
    { id: '+611', regions: ['overview', 'dc600'], pts: [[240.5, 74.0], [352.3, 74.0]], width: 1.45 },
    { id: '-611', regions: ['overview', 'dc600'], pts: [[252.5, 81.2], [352.3, 81.2]], width: 1.45 },
    { id: '+602', regions: ['overview', 'dc600'], pts: [[144.3, 107.6], [199.2, 107.6]], width: 1.5 },
    { id: '+602', regions: ['overview', 'dc600'], pts: [[208.0, 107.6], [236.1, 107.6]], width: 1.5 },
    { id: '-602', regions: ['overview', 'dc600'], pts: [[130.3, 120.2], [199.3, 120.2]], width: 1.5 },
    { id: '-602', regions: ['overview', 'dc600'], pts: [[208.1, 120.2], [224.7, 120.2]], width: 1.5 },
    { id: '+621', regions: ['overview', 'dc600'], pts: [[240.6, 113.1], [352.3, 113.1]], width: 1.45 },
    { id: '-621', regions: ['overview', 'dc600'], pts: [[252.5, 120.3], [352.3, 120.3]], width: 1.45 },
    { id: '+600', regions: ['overview', 'dc600'], pts: [[358.8, 74.0], [403.7, 74.0]], width: 1.65 },
    { id: '+600', regions: ['overview', 'dc600'], pts: [[416.2, 74.0], [444.4, 74.0]], width: 1.65 },
    { id: '-600', regions: ['overview', 'dc600'], pts: [[358.8, 81.2], [403.7, 81.2]], width: 1.65 },
    { id: '+631', regions: ['overview', 'dc600'], pts: [[240.8, 151.2], [288.5, 151.2]], width: 1.4 },
    { id: '-631', regions: ['overview', 'dc600'], pts: [[252.8, 166.1], [454.1, 166.1]], width: 1.35 },
    { id: '+603', regions: ['overview', 'dc600'], pts: [[121.5, 163.8], [199.3, 163.8]], width: 1.45 },
    { id: '+603', regions: ['overview', 'dc600'], pts: [[208.4, 163.8], [223.8, 163.8]], width: 1.45 },
    { id: '-603', regions: ['overview', 'dc600'], pts: [[121.5, 169.1], [199.3, 169.1]], width: 1.45 },
    { id: '-603', regions: ['overview', 'dc600'], pts: [[208.4, 169.1], [244.4, 169.1]], width: 1.45 },
    { id: '+118', regions: ['overview', 'dc600'], pts: [[369.7, 66.2], [386.8, 66.2]], width: 1.35 },
    { id: '+118', regions: ['overview', 'dc600'], pts: [[392.1, 66.2], [403.7, 66.2]], width: 1.35 },
    { id: '200', regions: ['overview', 'dc600', 'dc110_ctrl'], pts: [[422.7, 103.3], [434.0, 103.3]], width: 1.3 },

    // ==================== 客室电热 I / II (DR15 / DR16) ====================
    { id: '+605', regions: ['overview', 'dc600'], pts: [[341.4, 190], [341.4, 235]], width: 1.35 },
    { id: '+606', regions: ['overview', 'dc600'], pts: [[390.5, 190], [390.5, 235]], width: 1.35 },
    { id: '+615', regions: ['overview', 'dc600'], pts: [[341.7, 243.5], [341.7, 259.7]], width: 1.35 },
    { id: '+615', regions: ['overview', 'dc600'], pts: [[341.7, 264.0], [341.7, 286.1]], width: 1.35 },
    { id: '-615', regions: ['overview', 'dc600'], pts: [[353.3, 243.5], [353.3, 259.7]], width: 1.35 },
    { id: '-615', regions: ['overview', 'dc600'], pts: [[353.3, 264.0], [353.3, 286.1]], width: 1.35 },
    { id: '+616', regions: ['overview', 'dc600'], pts: [[390.5, 243.5], [390.5, 259.7]], width: 1.35 },
    { id: '+616', regions: ['overview', 'dc600'], pts: [[390.5, 264.0], [390.5, 286.1]], width: 1.35 },
    { id: '-616', regions: ['overview', 'dc600'], pts: [[402.1, 243.5], [402.1, 259.7]], width: 1.35 },
    { id: '-616', regions: ['overview', 'dc600'], pts: [[402.1, 264.0], [402.1, 286.1]], width: 1.35 },

    // ==================== AC380V 逆变输出干线 (精确 PDF Y) ====================
    { id: 'U1', phase: 'u', regions: ['overview', 'dc600', 'ac380'], pts: [[121.4, 177.7], [199.3, 177.7]], width: 1.4 },
    { id: 'V1', phase: 'v', regions: ['overview', 'dc600', 'ac380'], pts: [[121.4, 183.4], [199.3, 183.4]], width: 1.4 },
    { id: 'W1', phase: 'w', regions: ['overview', 'dc600', 'ac380'], pts: [[121.4, 188.9], [199.3, 188.9]], width: 1.4 },
    { id: 'U2', phase: 'u', regions: ['overview', 'dc600', 'ac380'], pts: [[121.4, 248.5], [199.3, 248.5]], width: 1.4 },
    { id: 'V2', phase: 'v', regions: ['overview', 'dc600', 'ac380'], pts: [[121.4, 254.3], [199.3, 254.3]], width: 1.4 },
    { id: 'W2', phase: 'w', regions: ['overview', 'dc600', 'ac380'], pts: [[121.4, 259.7], [199.3, 259.7]], width: 1.4 },

    // AC380V 空调机组1 水平三相汇流排 (避开 JK6 穿心孔 528.0..533.4)
    { id: 'U1', phase: 'u', branch: 'q11', regions: ['overview', 'ac380'], pts: [[439.1, 218.7], [528.0, 218.7]], width: 1.25 },
    { id: 'U1', phase: 'u', branch: 'q11', regions: ['overview', 'ac380'], pts: [[533.4, 218.7], [598.4, 218.7]], width: 1.25 },
    { id: 'V1', phase: 'v', branch: 'q11', regions: ['overview', 'ac380'], pts: [[443.4, 224.1], [528.0, 224.1]], width: 1.25 },
    { id: 'V1', phase: 'v', branch: 'q11', regions: ['overview', 'ac380'], pts: [[533.4, 224.1], [603.9, 224.1]], width: 1.25 },
    { id: 'W1', phase: 'w', branch: 'q11', regions: ['overview', 'ac380'], pts: [[447.7, 229.5], [528.0, 229.5]], width: 1.25 },
    { id: 'W1', phase: 'w', branch: 'q11', regions: ['overview', 'ac380'], pts: [[533.4, 229.5], [609.2, 229.5]], width: 1.25 },

    // AC380V 空调机组2 水平三相汇流排 (避开 JK7 穿心孔 577.3..582.7)
    { id: 'U2', phase: 'u', branch: 'q21', regions: ['overview', 'ac380'], pts: [[488.4, 358.9], [577.3, 358.9]], width: 1.25 },
    { id: 'U2', phase: 'u', branch: 'q21', regions: ['overview', 'ac380'], pts: [[582.7, 358.9], [648.1, 358.9]], width: 1.25 },
    { id: 'V2', phase: 'v', branch: 'q21', regions: ['overview', 'ac380'], pts: [[492.7, 364.3], [577.3, 364.3]], width: 1.25 },
    { id: 'V2', phase: 'v', branch: 'q21', regions: ['overview', 'ac380'], pts: [[582.7, 364.3], [653.5, 364.3]], width: 1.25 },
    { id: 'W2', phase: 'w', branch: 'q21', regions: ['overview', 'ac380'], pts: [[497.0, 369.6], [577.3, 369.6]], width: 1.25 },
    { id: 'W2', phase: 'w', branch: 'q21', regions: ['overview', 'ac380'], pts: [[582.7, 369.6], [658.8, 369.6]], width: 1.25 },

    // ==================== AC220V 三相四线零线网 (1C-3D，避开线槽 199..208) ====================
    { id: 'U3', phase: 'u', regions: ['overview', 'ac_neutral'], pts: [[152.0, 293.2], [199.3, 293.2]], width: 1.35 },
    { id: 'V3', phase: 'v', regions: ['overview', 'ac_neutral'], pts: [[152.0, 297.8], [199.3, 297.8]], width: 1.35 },
    { id: 'W3', phase: 'w', regions: ['overview', 'ac_neutral'], pts: [[152.0, 302.4], [199.3, 302.4]], width: 1.35 },
    { id: 'N3', regions: ['overview', 'ac_neutral'], pts: [[138.6, 307.0], [199.3, 307.0]], width: 1.65 },
    { id: 'U210', regions: ['overview', 'ac_neutral'], pts: [[177.6, 419.2], [199.9, 419.2]], width: 1.3 },
    { id: 'N210', regions: ['overview', 'ac_neutral'], pts: [[177.6, 423.0], [199.9, 423.0]], width: 1.3 },
    { id: 'U212', regions: ['overview', 'ac_neutral'], pts: [[182.0, 455.8], [199.2, 455.8]], width: 1.3 },
    { id: 'U212', regions: ['overview', 'ac_neutral'], pts: [[208.2, 455.8], [254.5, 455.8]], width: 1.3 },
    { id: 'N212', regions: ['overview', 'ac_neutral'], pts: [[182.0, 462.1], [199.2, 462.1]], width: 1.3 },
    { id: 'N212', regions: ['overview', 'ac_neutral'], pts: [[208.2, 462.1], [254.4, 462.1]], width: 1.3 },
    { id: 'U7', phase: 'u', regions: ['overview', 'ac_neutral'], pts: [[185.5, 477.9], [198.8, 477.9]], width: 1.3 },
    { id: 'U7', phase: 'u', regions: ['overview', 'ac_neutral'], pts: [[208.5, 477.9], [236.3, 477.9]], width: 1.3 },
    { id: 'N7', regions: ['overview', 'ac_neutral'], pts: [[184.5, 489.9], [198.7, 489.9]], width: 1.6 },
    { id: 'N7', regions: ['overview', 'ac_neutral'], pts: [[208.3, 489.9], [236.3, 489.9]], width: 1.6 },
    { id: 'U34', phase: 'u', regions: ['overview', 'ac380', 'ac_neutral'], pts: [[186.4, 511.7], [199.0, 511.7]], width: 1.3 },
    { id: 'U34', phase: 'u', regions: ['overview', 'ac380', 'ac_neutral'], pts: [[208.9, 511.7], [243.7, 511.7]], width: 1.3 },
    { id: 'V34', phase: 'v', regions: ['overview', 'ac380', 'ac_neutral'], pts: [[186.4, 517.2], [199.0, 517.2]], width: 1.3 },
    { id: 'V34', phase: 'v', regions: ['overview', 'ac380', 'ac_neutral'], pts: [[208.9, 517.2], [243.7, 517.2]], width: 1.3 },
    { id: 'W34', phase: 'w', regions: ['overview', 'ac380', 'ac_neutral'], pts: [[186.4, 523.1], [199.0, 523.1]], width: 1.3 },
    { id: 'W34', phase: 'w', regions: ['overview', 'ac380', 'ac_neutral'], pts: [[208.9, 523.1], [243.7, 523.1]], width: 1.3 },
    { id: 'U31', phase: 'u', regions: ['overview', 'ac_neutral'], pts: [[180.7, 536.8], [198.9, 536.8]], width: 1.25 },
    { id: 'U31', phase: 'u', regions: ['overview', 'ac_neutral'], pts: [[208.8, 536.8], [248.5, 536.8]], width: 1.25 },
    { id: 'V31', phase: 'v', regions: ['overview', 'ac_neutral'], pts: [[180.7, 544.0], [198.9, 544.0]], width: 1.25 },
    { id: 'V31', phase: 'v', regions: ['overview', 'ac_neutral'], pts: [[208.8, 544.0], [248.5, 544.0]], width: 1.25 },
    { id: 'W31', phase: 'w', regions: ['overview', 'ac_neutral'], pts: [[180.7, 550.8], [198.9, 550.8]], width: 1.25 },
    { id: 'W31', phase: 'w', regions: ['overview', 'ac_neutral'], pts: [[208.8, 550.8], [248.5, 550.8]], width: 1.25 },
    { id: 'N31', regions: ['overview', 'ac_neutral'], pts: [[180.7, 556.8], [198.9, 556.8]], width: 1.55 },
    { id: 'N31', regions: ['overview', 'ac_neutral'], pts: [[208.8, 556.8], [248.5, 556.8]], width: 1.55 },
    { id: 'U32', phase: 'u', regions: ['overview', 'ac_neutral'], pts: [[180.7, 568.7], [198.9, 568.7]], width: 1.25 },
    { id: 'U32', phase: 'u', regions: ['overview', 'ac_neutral'], pts: [[208.8, 568.7], [248.5, 568.7]], width: 1.25 },
    { id: 'V32', phase: 'v', regions: ['overview', 'ac_neutral'], pts: [[180.7, 575.9], [198.9, 575.9]], width: 1.25 },
    { id: 'V32', phase: 'v', regions: ['overview', 'ac_neutral'], pts: [[208.8, 575.9], [248.5, 575.9]], width: 1.25 },
    { id: 'W32', phase: 'w', regions: ['overview', 'ac_neutral'], pts: [[180.7, 582.6], [198.9, 582.6]], width: 1.25 },
    { id: 'W32', phase: 'w', regions: ['overview', 'ac_neutral'], pts: [[208.8, 582.6], [248.5, 582.6]], width: 1.25 },
    { id: 'N32', regions: ['overview', 'ac_neutral'], pts: [[180.7, 588.6], [198.9, 588.6]], width: 1.55 },
    { id: 'N32', regions: ['overview', 'ac_neutral'], pts: [[208.8, 588.6], [248.5, 588.6]], width: 1.55 },

    // ==================== DC110V 控制与互锁 (4A-6C，精确 PDF Y) ====================
    { id: '+111A', regions: ['overview', 'dc110_ctrl'], pts: [[478.8, 97.9], [493.6, 97.9]], width: 1.4 },
    { id: '540', regions: ['overview', 'dc110_ctrl'], pts: [[533.5, 97.9], [559.5, 97.9]], width: 1.4 },
    { id: '+191', regions: ['overview', 'dc110_ctrl'], pts: [[568.6, 97.8], [586.3, 97.8]], width: 1.4 },
    { id: '541', regions: ['overview', 'dc110_ctrl'], pts: [[533.5, 121.3], [560.4, 121.3]], width: 1.4 },
    { id: '+192', regions: ['overview', 'dc110_ctrl'], pts: [[568.6, 121.1], [586.3, 121.1]], width: 1.4 },
    { id: '+141', regions: ['overview', 'dc110_ctrl'], pts: [[488.4, 148.2], [509.5, 148.2]], width: 1.4 },
    { id: '198A', regions: ['overview', 'dc110_ctrl'], pts: [[553.0, 148.2], [586.7, 148.2]], width: 1.45 },
    { id: '+112', regions: ['overview', 'dc110_ctrl'], pts: [[643.5, 75.1], [684.9, 75.1]], width: 1.55 },
    { id: '-112', regions: ['overview', 'dc110_ctrl'], pts: [[643.5, 99.6], [652.2, 99.6]], width: 1.55 },
    { id: '+111A', regions: ['overview', 'dc110_ctrl'], pts: [[643.1, 232.9], [665.8, 232.9]], width: 1.35 },
    { id: '+111A', regions: ['overview', 'dc110_ctrl'], pts: [[643.1, 249.8], [665.8, 249.8]], width: 1.35 },
    { id: '+151', regions: ['overview', 'dc110_ctrl'], pts: [[672.3, 232.9], [699.3, 232.9]], width: 1.4 },
    { id: '+152', regions: ['overview', 'dc110_ctrl'], pts: [[672.3, 249.8], [699.3, 249.8]], width: 1.4 },

    // ==================== DY1 电源 (FU16 → DC110V → ±24V / ±12V / AGND) ====================
    { id: '+111', regions: ['overview', 'dc24', 'dc12'], pts: [[622, 290.8], [635.8, 290.8]], width: 1.35 },
    { id: '+114', regions: ['overview', 'dc24', 'dc12'], pts: [[643.4, 290.8], [656.0, 290.8]], width: 1.35 },
    { id: '-111', regions: ['overview', 'dc24', 'dc12'], pts: [[622, 296.1], [656.0, 296.1]], width: 1.35 },
    { id: '+24V', regions: ['overview', 'dc24'], pts: [[693.8, 290.8], [705, 290.8]], width: 1.45 },
    { id: '-24V', regions: ['overview', 'dc24'], pts: [[693.8, 296.1], [705, 296.1]], width: 1.45 },
    { id: '+12V', regions: ['overview', 'dc12'], pts: [[667.3, 305.6], [667.3, 312.5]], width: 1.4 },
    { id: '-12V', regions: ['overview', 'dc12'], pts: [[674.0, 305.6], [674.0, 312.5]], width: 1.4 },
    { id: 'AGND', regions: ['overview', 'dc12'], pts: [[674.0, 305.6], [681.3, 308.4], [681.3, 312.5]], width: 1.4 },

    // ==================== Row E: DC110V 水平母线 (精确 PDF 矢量坐标) ====================
    { id: '+110', regions: ['overview', 'dc110_load'], pts: [[68, 618.9], [115.9, 618.9]], width: 1.7 },
    { id: '-110', regions: ['overview', 'dc110_load'], pts: [[68, 670.9], [115.9, 670.9]], width: 1.7 },
    { id: '+142', regions: ['overview', 'dc110_load'], pts: [[119.5, 618.9], [236.2, 618.9]], width: 1.65 },
    { id: '+121', regions: ['overview', 'dc110_load'], pts: [[239.6, 618.8], [372.0, 618.8]], width: 1.7 },
    { id: '+113', regions: ['overview', 'dc110_load'], pts: [[119.3, 644.3], [151.0, 644.3]], width: 1.5 },
    { id: '+113', regions: ['overview', 'dc110_load'], pts: [[184.0, 644.3], [237.3, 644.3]], width: 1.5 },
    { id: '+113', regions: ['overview', 'dc110_load'], pts: [[228.7, 624.2], [676.7, 624.2]], width: 1.55 },
    { id: '+111', regions: ['overview', 'dc110_load'], pts: [[240.4, 632.0], [279.1, 632.0]], width: 1.55 },
    // 真实 -111 负母线 (y=637.5, + Q20出线 670.9 + 竖向连接 250.9 + 水平桥接 674.7)
    { id: '-111', regions: ['overview', 'dc110_load'], pts: [[119.5, 670.9], [130.1, 670.9]], width: 1.55 },
    { id: '-111', regions: ['overview', 'dc110_load'], pts: [[179.4, 674.7], [250.9, 674.7]], width: 1.5 },
    { id: '-111', regions: ['overview', 'dc110_load'], pts: [[250.9, 637.5], [250.9, 674.6]], width: 1.45 },
    { id: '-111', regions: ['overview', 'dc110_load'], pts: [[250.9, 637.5], [681.3, 637.5]], width: 1.6 },

    // ==================== Row E: 18 列竖向正/负支路 (精确对齐上下两段) ====================
    // Q36 充电机控制 (+130 / -111)
    { id: '+130', regions: ['overview', 'dc110_load'], pts: [[266.2, 632.0], [266.2, 648.5]], width: 1.2 },
    { id: '+130', regions: ['overview', 'dc110_load'], pts: [[266.2, 652.2], [266.2, 708.0]], width: 1.2 },
    { id: '-111', regions: ['overview', 'dc110_load'], pts: [[270.4, 637.5], [270.4, 708.0]], width: 1.1 },
    // Q35 逆变器控制 (+135 / -111)
    { id: '+135', regions: ['overview', 'dc110_load'], pts: [[279.1, 632.0], [279.1, 648.5]], width: 1.2 },
    { id: '+135', regions: ['overview', 'dc110_load'], pts: [[279.1, 652.2], [279.1, 712.4]], width: 1.2 },
    { id: '-111', regions: ['overview', 'dc110_load'], pts: [[283.3, 637.5], [283.3, 712.4]], width: 1.1 },
    // Q9 半夜灯 (+101 / -101)
    { id: '+101', regions: ['overview', 'dc110_load'], pts: [[293.9, 618.8], [293.9, 646.8]], width: 1.2 },
    { id: '+101', regions: ['overview', 'dc110_load'], pts: [[293.9, 654.4], [293.9, 666.3]], width: 1.2 },
    { id: '+101', regions: ['overview', 'dc110_load'], pts: [[293.9, 669.8], [293.9, 685.8]], width: 1.2 },
    { id: '-101', regions: ['overview', 'dc110_load'], pts: [[302.5, 637.5], [302.5, 646.8]], width: 1.1 },
    { id: '-101', regions: ['overview', 'dc110_load'], pts: [[302.5, 654.4], [302.5, 713.4]], width: 1.1 },
    // Q10 终夜灯 (+103 / -103)
    { id: '+103', regions: ['overview', 'dc110_load'], pts: [[312.0, 618.8], [312.0, 646.8]], width: 1.2 },
    { id: '+103', regions: ['overview', 'dc110_load'], pts: [[312.0, 654.4], [312.0, 666.3]], width: 1.2 },
    { id: '+103', regions: ['overview', 'dc110_load'], pts: [[312.0, 669.9], [312.0, 685.8]], width: 1.2 },
    { id: '-103', regions: ['overview', 'dc110_load'], pts: [[320.1, 637.5], [320.1, 646.8]], width: 1.1 },
    { id: '-103', regions: ['overview', 'dc110_load'], pts: [[320.1, 654.4], [320.1, 713.4]], width: 1.1 },
    // Q45 厕所有无人显示 (+136 / -111)
    { id: '+136', regions: ['overview', 'dc110_load'], pts: [[330.9, 618.8], [330.9, 647.7]], width: 1.2 },
    { id: '+136', regions: ['overview', 'dc110_load'], pts: [[330.9, 651.4], [330.9, 685.0]], width: 1.2 },
    { id: '+136', regions: ['overview', 'dc110_load'], pts: [[330.9, 694.5], [330.9, 712.6]], width: 1.2 },
    { id: '-111', regions: ['overview', 'dc110_load'], pts: [[336.0, 637.5], [336.0, 685.8]], width: 1.1 },
    { id: '-111', regions: ['overview', 'dc110_load'], pts: [[336.0, 694.5], [336.0, 712.6]], width: 1.1 },
    // Q37 开水炉控制 (+122 / -111)
    { id: '+122', regions: ['overview', 'dc110_load'], pts: [[356.0, 618.8], [356.0, 648.6]], width: 1.2 },
    { id: '+122', regions: ['overview', 'dc110_load'], pts: [[356.0, 652.3], [356.0, 685.9]], width: 1.2 },
    { id: '+122', regions: ['overview', 'dc110_load'], pts: [[356.0, 693.5], [356.0, 712.4]], width: 1.2 },
    { id: '-111', regions: ['overview', 'dc110_load'], pts: [[360.7, 637.5], [360.7, 648.6]], width: 1.1 },
    { id: '-111', regions: ['overview', 'dc110_load'], pts: [[360.7, 652.3], [360.7, 685.9]], width: 1.1 },
    { id: '-111', regions: ['overview', 'dc110_load'], pts: [[360.7, 693.5], [360.7, 712.4]], width: 1.1 },
    // Q38 单相逆变器 (+140 / -140)
    { id: '+140', regions: ['overview', 'dc110_load'], pts: [[372.0, 618.8], [372.0, 653.5]], width: 1.2 },
    { id: '+140', regions: ['overview', 'dc110_load'], pts: [[372.1, 656.7], [372.1, 686.8]], width: 1.2 },
    { id: '+140', regions: ['overview', 'dc110_load'], pts: [[372.1, 693.7], [372.1, 710.6]], width: 1.2 },
    { id: '-140', regions: ['overview', 'dc110_load'], pts: [[376.2, 637.5], [376.2, 653.5]], width: 1.1 },
    { id: '-140', regions: ['overview', 'dc110_load'], pts: [[376.3, 656.7], [376.3, 686.8]], width: 1.1 },
    { id: '-140', regions: ['overview', 'dc110_load'], pts: [[376.3, 693.7], [376.3, 710.6]], width: 1.1 },
    // Q29 TCKZ/集便控制 (+129 / -111)
    { id: '+129', regions: ['overview', 'dc110_load'], pts: [[387.8, 624.2], [387.8, 662.9]], width: 1.2 },
    { id: '+129', regions: ['overview', 'dc110_load'], pts: [[387.8, 666.6], [387.8, 685.9]], width: 1.2 },
    { id: '+129', regions: ['overview', 'dc110_load'], pts: [[387.8, 693.5], [387.8, 712.4]], width: 1.2 },
    { id: '-111', regions: ['overview', 'dc110_load'], pts: [[392.5, 637.5], [392.5, 685.9]], width: 1.1 },
    { id: '-111', regions: ['overview', 'dc110_load'], pts: [[392.5, 693.5], [392.5, 712.4]], width: 1.1 },
    // Q89 视频监控装置 (+189 / -189)
    { id: '+189', regions: ['overview', 'dc110_load'], pts: [[411.4, 624.2], [411.4, 663.9]], width: 1.2 },
    { id: '+189', regions: ['overview', 'dc110_load'], pts: [[411.4, 667.6], [411.4, 686.9]], width: 1.2 },
    { id: '+189', regions: ['overview', 'dc110_load'], pts: [[411.4, 694.5], [411.4, 713.4]], width: 1.2 },
    { id: '-189', regions: ['overview', 'dc110_load'], pts: [[416.2, 637.5], [416.2, 663.9]], width: 1.1 },
    { id: '-189', regions: ['overview', 'dc110_load'], pts: [[416.2, 667.6], [416.2, 686.9]], width: 1.1 },
    { id: '-189', regions: ['overview', 'dc110_load'], pts: [[416.2, 694.5], [416.2, 713.4]], width: 1.1 },
    // Q55 无线局域网控制 (+160 / -111)
    { id: '+160', regions: ['overview', 'dc110_load'], pts: [[429.8, 624.0], [429.8, 652.3]], width: 1.2 },
    { id: '+160', regions: ['overview', 'dc110_load'], pts: [[429.9, 655.5], [429.9, 685.7]], width: 1.2 },
    { id: '+160', regions: ['overview', 'dc110_load'], pts: [[429.9, 692.5], [429.9, 709.3]], width: 1.2 },
    { id: '-111', regions: ['overview', 'dc110_load'], pts: [[433.9, 637.4], [433.9, 685.7]], width: 1.1 },
    { id: '-111', regions: ['overview', 'dc110_load'], pts: [[433.9, 692.5], [433.9, 709.3]], width: 1.1 },
    // FU12 声光指示/ZWY轴温仪 (+116)
    { id: '+116', regions: ['overview', 'dc110_load'], pts: [[475.0, 624.2], [475.0, 646.5]], width: 1.2 },
    { id: '+116', regions: ['overview', 'dc110_load'], pts: [[474.9, 655.0], [474.9, 684.9]], width: 1.2 },
    // FU18 轴报记录仪/照明控制箱 (+110C)
    { id: '+110C', regions: ['overview', 'dc110_load'], pts: [[548.1, 645.2], [548.1, 657.0]], width: 1.2 },
    { id: '+110C', regions: ['overview', 'dc110_load'], pts: [[548.1, 668.5], [548.1, 685.0]], width: 1.2 },
    // Q32 洗脸室灯 (+132 / -111)
    { id: '+132', regions: ['overview', 'dc110_load'], pts: [[623.8, 624.1], [623.8, 667.3]], width: 1.2 },
    { id: '+132', regions: ['overview', 'dc110_load'], pts: [[623.8, 672.0], [623.8, 684.8]], width: 1.2 },
    { id: '+132', regions: ['overview', 'dc110_load'], pts: [[623.8, 694.4], [623.8, 725.8]], width: 1.2 },
    { id: '-111', regions: ['overview', 'dc110_load'], pts: [[628.3, 637.5], [628.3, 684.8]], width: 1.1 },
    { id: '-111', regions: ['overview', 'dc110_load'], pts: [[628.3, 694.4], [628.3, 725.8]], width: 1.1 },
    // Q31 应急灯 (+131 / -111)
    { id: '+131', regions: ['overview', 'dc110_load'], pts: [[647.9, 624.1], [647.9, 643.8]], width: 1.2 },
    { id: '+131', regions: ['overview', 'dc110_load'], pts: [[647.9, 648.2], [647.9, 668.7]], width: 1.2 },
    { id: '+131', regions: ['overview', 'dc110_load'], pts: [[647.6, 671.9], [647.6, 685.8]], width: 1.2 },
    { id: '+131', regions: ['overview', 'dc110_load'], pts: [[647.6, 693.4], [647.6, 709.4]], width: 1.2 },
    { id: '-111', regions: ['overview', 'dc110_load'], pts: [[651.7, 637.5], [651.7, 685.8]], width: 1.1 },
    { id: '-111', regions: ['overview', 'dc110_load'], pts: [[651.6, 693.4], [651.6, 710.4]], width: 1.1 },
    // Q43 检修灯 (+143 / -111)
    { id: '+143', regions: ['overview', 'dc110_load'], pts: [[676.8, 624.2], [676.8, 645.3]], width: 1.2 },
    { id: '+143', regions: ['overview', 'dc110_load'], pts: [[676.7, 649.5], [676.7, 668.6]], width: 1.2 },
    { id: '-111', regions: ['overview', 'dc110_load'], pts: [[681.3, 637.5], [681.3, 668.6]], width: 1.1 },
    // FU13 / FU14 防滑器 FHQ (+115 / -115)
    { id: '+115', regions: ['overview', 'dc110_load'], pts: [[740.4, 629.7], [740.4, 641.0]], width: 1.2 },
    { id: '+115', regions: ['overview', 'dc110_load'], pts: [[740.4, 649.0], [740.4, 658.0]], width: 1.2 },
    { id: '-115', regions: ['overview', 'dc110_load'], pts: [[746.1, 630.2], [746.1, 641.0]], width: 1.15 },
    { id: '-115', regions: ['overview', 'dc110_load'], pts: [[746.1, 649.0], [746.1, 658.0]], width: 1.15 },
    // Q12 侧灯电源 (+117A)
    { id: '+117A', regions: ['overview', 'dc110_load'], pts: [[951.9, 629.6], [951.9, 636.3]], width: 1.2 },
    { id: '+117A', regions: ['overview', 'dc110_load'], pts: [[951.7, 641.2], [951.7, 686.5]], width: 1.2 },
    { id: '+117A', regions: ['overview', 'dc110_load'], pts: [[951.7, 694.8], [951.7, 709.4]], width: 1.2 },

    // ==================== DC48V (DY2 / DY3，精确 PDF Y) ====================
    { id: '+148', regions: ['overview', 'dc110_load', 'dc48'], pts: [[786.0, 598.2], [801.6, 598.2]], width: 1.45 },
    { id: '+48V1', regions: ['overview', 'dc110_load', 'dc48'], pts: [[848.0, 598.2], [917.5, 598.2]], width: 1.55 },
    { id: '-48V', regions: ['overview', 'dc110_load', 'dc48'], pts: [[848.0, 604.8], [910.9, 604.8]], width: 1.45 },
    { id: '+158', regions: ['overview', 'dc110_load', 'dc48'], pts: [[783.6, 637.6], [800.3, 637.6]], width: 1.45 },
    { id: '+48V3', regions: ['overview', 'dc110_load', 'dc48'], pts: [[849.1, 637.5], [900.6, 637.5]], width: 1.55 },
    { id: '-48V1', regions: ['overview', 'dc110_load', 'dc48'], pts: [[849.1, 642.8], [895.3, 642.8]], width: 1.45 }
  ];

  // === 空调机组1 全7条支路完整三相 (U/V/W) 竖向导线 (精确对齐 PDF) ===
  add3PhaseVert(CAD_WIRES, [551.4, 556.9, 562.2], 188.3, 204.4, 'U1', 'q11', 1.2, ['U1', 'V1', 'W1']);
  add3PhaseVert(CAD_WIRES, [551.4, 556.9, 562.2], 209.2, 235.6, 'U1', 'q11', 1.2, ['U1', 'V1', 'W1']);
  add3PhaseVert(CAD_WIRES, [439.1, 443.4, 447.7], [218.7, 224.1, 229.5], 243.8, 'U1', 'q11', 1.15, ['U1', 'V1', 'W1']);
  add3PhaseVert(CAD_WIRES, [439.1, 443.4, 447.7], 247.1, 265.0, 'U19', 'dr12', 1.15);
  add3PhaseVert(CAD_WIRES, [439.1, 443.4, 447.7], 268.4, 285.0, 'U19', 'dr12', 1.15);
  add3PhaseVert(CAD_WIRES, [460.3, 464.7, 469.0], [218.7, 224.1, 229.5], 243.8, 'U1', 'q11', 1.15, ['U1', 'V1', 'W1']);
  add3PhaseVert(CAD_WIRES, [460.3, 464.7, 469.0], 247.1, 265.0, 'U18', 'dr11', 1.15);
  add3PhaseVert(CAD_WIRES, [460.3, 464.7, 469.0], 268.4, 285.0, 'U18', 'dr11', 1.15);
  add3PhaseVert(CAD_WIRES, [484.1, 489.4, 494.8], [218.7, 224.1, 229.5], 242.8, 'U1', 'q11', 1.15, ['U1', 'V1', 'W1']);
  add3PhaseVert(CAD_WIRES, [484.1, 489.4, 494.8], 247.0, 284.2, 'U17', 'm17', 1.2);
  add3PhaseVert(CAD_WIRES, [511.2, 516.6, 522.0], [218.7, 224.1, 229.5], 242.8, 'U1', 'q11', 1.15, ['U1', 'V1', 'W1']);
  add3PhaseVert(CAD_WIRES, [511.2, 516.6, 522.0], 246.9, 284.2, 'U16', 'm16', 1.25, ['U16', 'V16', 'W16']);
  add3PhaseVert(CAD_WIRES, [551.4, 556.9, 562.2], 240.1, 284.2, 'U14', 'm14', 1.2);
  add3PhaseVert(CAD_WIRES, [579.0, 584.4, 589.8], [218.7, 224.1, 229.5], 235.6, 'U1', 'q11', 1.15, ['U1', 'V1', 'W1']);
  add3PhaseVert(CAD_WIRES, [579.0, 584.4, 589.8], 239.8, 284.2, 'U11', 'm11', 1.15);
  add3PhaseVert(CAD_WIRES, [598.5, 603.9, 609.2], [218.7, 224.1, 229.5], 235.6, 'U1', 'q11', 1.15, ['U1', 'V1', 'W1']);
  add3PhaseVert(CAD_WIRES, [598.5, 603.9, 609.2], 239.8, 284.2, 'U11', 'm11', 1.15);

  // === 空调机组2 全7条支路完整三相 (U/V/W) 竖向导线 (精确对齐 PDF) ===
  add3PhaseVert(CAD_WIRES, [601.1, 606.5, 611.9], 323.8, 344.5, 'U2', 'q21', 1.2, ['U2', 'V2', 'W2']);
  add3PhaseVert(CAD_WIRES, [601.1, 606.5, 611.9], 349.4, 375.8, 'U2', 'q21', 1.2, ['U2', 'V2', 'W2']);
  add3PhaseVert(CAD_WIRES, [488.4, 492.7, 497.0], [358.9, 364.3, 369.6], 384.1, 'U2', 'q21', 1.15, ['U2', 'V2', 'W2']);
  add3PhaseVert(CAD_WIRES, [488.4, 492.7, 497.0], 387.4, 405.3, 'U29', 'dr22', 1.15);
  add3PhaseVert(CAD_WIRES, [488.4, 492.7, 497.0], 408.6, 425.1, 'U29', 'dr22', 1.15);
  add3PhaseVert(CAD_WIRES, [509.6, 513.9, 518.3], [358.9, 364.3, 369.6], 384.1, 'U2', 'q21', 1.15, ['U2', 'V2', 'W2']);
  add3PhaseVert(CAD_WIRES, [509.6, 513.9, 518.3], 387.4, 405.3, 'U28', 'dr21', 1.15);
  add3PhaseVert(CAD_WIRES, [509.6, 513.9, 518.3], 408.6, 425.1, 'U28', 'dr21', 1.15);
  add3PhaseVert(CAD_WIRES, [533.3, 538.7, 544.1], [358.9, 364.3, 369.6], 383.1, 'U2', 'q21', 1.15, ['U2', 'V2', 'W2']);
  add3PhaseVert(CAD_WIRES, [533.3, 538.7, 544.1], 387.2, 424.5, 'U27', 'm27', 1.2);
  add3PhaseVert(CAD_WIRES, [560.5, 565.9, 571.3], [358.9, 364.3, 369.6], 383.1, 'U2', 'q21', 1.15, ['U2', 'V2', 'W2']);
  add3PhaseVert(CAD_WIRES, [560.5, 565.9, 571.3], 387.1, 424.5, 'U26', 'm26', 1.25);
  add3PhaseVert(CAD_WIRES, [601.1, 606.5, 611.9], 380.3, 424.5, 'U2', 'm24', 1.2);
  add3PhaseVert(CAD_WIRES, [628.7, 634.0, 639.5], [358.9, 364.3, 369.6], 375.8, 'U2', 'q21', 1.15, ['U2', 'V2', 'W2']);
  add3PhaseVert(CAD_WIRES, [628.7, 634.0, 639.5], 379.9, 424.5, 'U2', 'm21', 1.15);
  add3PhaseVert(CAD_WIRES, [648.2, 653.5, 658.9], [358.9, 364.3, 369.6], 375.8, 'U2', 'q21', 1.15, ['U2', 'V2', 'W2']);
  add3PhaseVert(CAD_WIRES, [648.2, 653.5, 658.9], 379.9, 424.5, 'U2', 'm21', 1.15);

  // 可点击断路器/熔断器热区 (紧贴开关触头本体，共 49 处，透明细框零遮挡)
  var CAD_BREAKERS = [
    { id: 'Q1', x: 238, y: 79, w: 12, h: 22, regions: ['overview', 'dc600'] },
    { id: 'Q2', x: 238, y: 118, w: 12, h: 22, regions: ['overview', 'dc600'] },
    { id: 'Q3', x: 238, y: 156, w: 12, h: 22, regions: ['overview', 'dc600'] },
    { id: 'FU1', x: 341.4, y: 185, w: 7, h: 11, regions: ['overview', 'dc600'] },
    { id: 'FU2', x: 390.5, y: 184.5, w: 7, h: 11, regions: ['overview', 'dc600'] },
    { id: 'Q15', x: 347.5, y: 238, w: 15, h: 8, regions: ['overview', 'dc600'] },
    { id: 'Q16', x: 396.3, y: 238, w: 15, h: 8, regions: ['overview', 'dc600'] },
    { id: 'Q11', x: 556.8, y: 206.5, w: 16, h: 7, regions: ['overview', 'ac380'] },
    { id: 'Q21', x: 606.5, y: 346.5, w: 16, h: 7, regions: ['overview', 'ac380'] },
    { id: 'Q14', x: 443.4, y: 245.5, w: 13, h: 6, regions: ['overview', 'ac380'] },
    { id: 'Q13', x: 464.7, y: 245.5, w: 13, h: 6, regions: ['overview', 'ac380'] },
    { id: 'Q24', x: 492.7, y: 385.5, w: 13, h: 6, regions: ['overview', 'ac380'] },
    { id: 'Q23', x: 513.9, y: 385.5, w: 13, h: 6, regions: ['overview', 'ac380'] },
    { id: 'Q8', x: 259, y: 459, w: 11, h: 12, regions: ['overview', 'ac_neutral'] },
    { id: 'Q5', x: 242, y: 484, w: 11, h: 16, regions: ['overview', 'ac_neutral'] },
    { id: 'Q6', x: 247, y: 516, w: 11, h: 16, regions: ['overview', 'ac380', 'ac_neutral'] },
    { id: 'Q17', x: 263, y: 547, w: 12, h: 24, regions: ['overview', 'ac_neutral'] },
    { id: 'Q22', x: 263, y: 578, w: 12, h: 24, regions: ['overview', 'ac_neutral'] },
    { id: 'Q18', x: 484.5, y: 148.2, w: 12, h: 6, regions: ['overview', 'dc110_ctrl'] },
    { id: 'Q4', x: 640.0, y: 87.3, w: 10, h: 28, regions: ['overview', 'dc110_ctrl'] },
    { id: 'Q41', x: 686, y: 160.1, w: 12, h: 6, regions: ['overview', 'dc110_ctrl'] },
    { id: 'Q42', x: 686, y: 180.7, w: 12, h: 6, regions: ['overview', 'dc110_ctrl'] },
    { id: 'FU16', x: 639.6, y: 290.8, w: 7.6, h: 4.0, regions: ['overview', 'dc24', 'dc12'] },
    // Row E 精确开关触头坐标
    { id: 'Q30', x: 117.7, y: 618.9, w: 10, h: 6.5, regions: ['overview', 'dc110_load'] },
    { id: 'Q44', x: 99.5, y: 629.4, w: 7, h: 11, regions: ['overview', 'dc110_load'] },
    { id: 'Q20', x: 117.7, y: 670.9, w: 10, h: 6.5, regions: ['overview', 'dc110_load'] },
    { id: 'Q19', x: 237.8, y: 632.0, w: 10, h: 6.5, regions: ['overview', 'dc110_load'] },
    { id: 'Q36', x: 266.2, y: 650.4, w: 7, h: 8, regions: ['overview', 'dc110_load'] },
    { id: 'Q35', x: 279.1, y: 650.4, w: 7, h: 8, regions: ['overview', 'dc110_load'] },
    { id: 'Q9', x: 298.2, y: 650.7, w: 12, h: 8, regions: ['overview', 'dc110_load'] },
    { id: 'Q10', x: 316.0, y: 650.7, w: 12, h: 8, regions: ['overview', 'dc110_load'] },
    { id: 'Q45', x: 330.9, y: 649.5, w: 7, h: 8, regions: ['overview', 'dc110_load'] },
    { id: 'Q37', x: 358.3, y: 650.5, w: 9, h: 8, regions: ['overview', 'dc110_load'] },
    { id: 'Q38', x: 374.1, y: 655.1, w: 9, h: 8, regions: ['overview', 'dc110_load'] },
    { id: 'Q29', x: 387.8, y: 664.8, w: 7, h: 8, regions: ['overview', 'dc110_load'] },
    { id: 'Q89', x: 413.8, y: 665.8, w: 9, h: 8, regions: ['overview', 'dc110_load'] },
    { id: 'Q55', x: 429.8, y: 653.9, w: 7, h: 8, regions: ['overview', 'dc110_load'] },
    { id: 'FU12', x: 475.0, y: 650.8, w: 5.0, h: 8.0, regions: ['overview', 'dc110_load'] },
    { id: 'FU18', x: 548.1, y: 662.9, w: 5.0, h: 8.0, regions: ['overview', 'dc110_load'] },
    { id: 'Q32', x: 623.8, y: 669.6, w: 7, h: 8, regions: ['overview', 'dc110_load'] },
    { id: 'Q31', x: 647.9, y: 646.0, w: 7, h: 8, regions: ['overview', 'dc110_load'] },
    { id: 'Q43', x: 676.8, y: 647.4, w: 7, h: 8, regions: ['overview', 'dc110_load'] },
    { id: 'FU13', x: 740.4, y: 645.0, w: 5.0, h: 8.0, regions: ['overview', 'dc110_load'] },
    { id: 'FU14', x: 746.1, y: 645.0, w: 5.0, h: 8.0, regions: ['overview', 'dc110_load'] },
    { id: 'FU15', x: 781.5, y: 598.2, w: 9.0, h: 4.5, regions: ['overview', 'dc110_load', 'dc48'] },
    { id: 'FU11', x: 868.8, y: 598.2, w: 9.0, h: 4.5, regions: ['overview', 'dc110_load', 'dc48'] },
    { id: 'FU24', x: 779.1, y: 637.6, w: 9.0, h: 4.5, regions: ['overview', 'dc110_load', 'dc48'] },
    { id: 'FU25', x: 870.0, y: 637.5, w: 9.0, h: 4.5, regions: ['overview', 'dc110_load', 'dc48'] },
    { id: 'Q12', x: 955.2, y: 638.8, w: 11, h: 7, regions: ['overview', 'dc110_load'] }
  ];

  // 动态发光/可点击器件与全车负载箱覆盖层 (零遮挡透明细框)
  var CAD_COMPONENTS = [
    // DC600V 主控器件
    { id: 'KM1', wireId: 'KM1_COIL', x: 346.0, y: 69.0, w: 19.0, h: 17.0, kind: 'relay', regions: ['overview', 'dc600'] },
    { id: 'KM2', wireId: 'KM2_NC', x: 348.0, y: 112.0, w: 17.0, h: 14.0, kind: 'relay', regions: ['overview', 'dc600'] },
    { id: 'FU5_FUSE', wireId: 'FU5_FUSE', x: 274.8, y: 63.0, w: 3.4, h: 6.5, kind: 'fuse', label: 'FU5', regions: ['overview', 'dc600', 'dc12'] },
    { id: 'FU6_FUSE', wireId: 'FU6_FUSE', x: 274.8, y: 103.2, w: 3.4, h: 6.5, kind: 'fuse', label: 'FU6', regions: ['overview', 'dc600', 'dc12'] },
    { id: 'VD0_DIODE', wireId: 'VD0_DIODE', x: 544.5, y: 144.2, w: 8, h: 8, kind: 'fuse', label: 'VD0', regions: ['overview', 'dc110_ctrl'] },
    { id: 'JYJC', wireId: '200', x: 396.6, y: 100.9, w: 26.1, h: 16.4, kind: 'jyjc', regions: ['overview', 'dc600'] },
    { id: 'DR15', wireId: 'DR15_INSUL', x: 334, y: 294, w: 26, h: 21.5, kind: 'heater', label: 'DR15', regions: ['overview', 'dc600'] },
    { id: 'DR16', wireId: 'DR16_INSUL', x: 383, y: 294, w: 26, h: 21.5, kind: 'heater', label: 'DR16', regions: ['overview', 'dc600'] },
    { id: 'NBQ1', x: 105.2, y: 161.0, w: 16.2, h: 69.6, kind: 'nbq1', regions: ['overview', 'dc600', 'ac380'] },
    { id: 'NBQ2', x: 105.2, y: 236.7, w: 16.2, h: 51.3, kind: 'nbq2', regions: ['overview', 'dc600', 'ac380'] },
    { id: 'CDQ', x: 101.5, y: 337.5, w: 74.4, h: 53.0, kind: 'cdq', regions: ['overview', 'dc600', 'ac_neutral'] },
    { id: 'DY1', x: 656.0, y: 285.8, w: 37.8, h: 19.8, kind: 'dy1', regions: ['overview', 'dc24', 'dc12'] },
    { id: 'DY2', wireId: 'FU15_FUSE', x: 801.6, y: 592.1, w: 46.4, h: 24.4, kind: 'dy2', regions: ['overview', 'dc110_load', 'dc48'] },
    { id: 'DY3', wireId: 'FU24_FUSE', x: 800.2, y: 631.2, w: 48.8, h: 25.6, kind: 'dy3', regions: ['overview', 'dc110_load', 'dc48'] },
    { id: 'PLC1', x: 960.4, y: 123.6, w: 45.9, h: 421.8, kind: 'plc1', regions: ['overview', 'dc24'] },
    { id: 'PLC2', x: 396.0, y: 337.0, w: 59.0, h: 172.0, kind: 'plc2', regions: ['overview', 'dc24'] },

    // 发光柜面指示灯 HL1~HL6 (精确圆心，透光光环不遮字)
    { id: 'HL1', x: 726.3, y: 520.2, kind: 'lamp', regions: ['overview', 'dc110_ctrl'] },
    { id: 'HL2', x: 748.8, y: 520.2, kind: 'lamp', regions: ['overview', 'dc110_ctrl'] },
    { id: 'HL3', x: 769.6, y: 520.2, kind: 'lamp', regions: ['overview', 'dc110_ctrl'] },
    { id: 'HL4', x: 787.0, y: 520.2, kind: 'lamp', regions: ['overview', 'dc110_ctrl'] },
    { id: 'HL5', x: 803.6, y: 520.2, kind: 'lamp', regions: ['overview', 'dc110_ctrl'] },
    { id: 'HL6', x: 818.8, y: 520.2, kind: 'lamp', regions: ['overview', 'dc110_ctrl'] },

    // === AC220V 左侧 6 大负载箱 (实时发光 + 可点击设故障) ===
    { id: 'INV1_BOX', label: '1~ 单相逆变器', x: 138, y: 400, w: 36, h: 25, kind: 'load_box', auxKey: 'inv1', wireId: '+140', regions: ['overview', 'ac_neutral'] },
    { id: 'CZ_SOCKET', label: '交流插座 CZ', x: 166.4, y: 453.9, w: 15.5, h: 10.3, kind: 'load_box', auxKey: 'czPower', wireId: 'U212', regions: ['overview', 'ac_neutral'] },
    { id: 'PFJ_FAN', label: 'PFJ 排风机', x: 171.7, y: 482.0, r: 7.6, kind: 'load_box', auxKey: 'pfj', wireId: 'N7', regions: ['overview', 'ac_neutral'] },
    { id: 'BOILER_380', label: '电开水炉 (AC380V)', x: 170.3, y: 508.7, w: 15.9, h: 19.3, kind: 'load_box', auxKey: 'boiler', wireId: 'U34', warm: true, regions: ['overview', 'ac380', 'ac_neutral'] },
    { id: 'HEAT1_BOX', label: '集便器伴热1', x: 160.7, y: 532.6, w: 19.9, h: 25.6, kind: 'load_box', auxKey: 'heat1', wireId: 'N31', warm: true, regions: ['overview', 'ac_neutral'] },
    { id: 'HEAT2_BOX', label: '集便器伴热2', x: 160.7, y: 564.4, w: 19.9, h: 25.6, kind: 'load_box', auxKey: 'heat2', wireId: 'N32', warm: true, regions: ['overview', 'ac_neutral'] },

    // === 空调机组1 & 2 全 12 台电机/预热器 (实时运行高亮 + 可点击设故障) ===
    { id: 'DR12_LOAD', label: 'DR12 预热器1-2', x: 438.0, y: 304.1, w: 10.8, h: 6.8, kind: 'motor', branch: 'dr12', wireId: 'U19', warm: true, regions: ['overview', 'ac380'] },
    { id: 'DR11_LOAD', label: 'DR11 预热器1-1', x: 459.3, y: 304.1, w: 10.8, h: 6.8, kind: 'motor', branch: 'dr11', wireId: 'U18', warm: true, regions: ['overview', 'ac380'] },
    { id: 'M17_LOAD', label: 'M17 压缩机1-2', x: 489.4, y: 305.5, r: 4.3, kind: 'motor', branch: 'm17', wireId: 'U17', regions: ['overview', 'ac380'] },
    { id: 'M16_LOAD', label: 'M16 压缩机1-1', x: 516.6, y: 305.5, r: 4.3, kind: 'motor', branch: 'm16', wireId: 'U16', regions: ['overview', 'ac380'] },
    { id: 'M14_LOAD', label: 'M14 冷凝风机14', x: 556.9, y: 305.5, r: 4.3, kind: 'motor', branch: 'm14', wireId: 'U14', regions: ['overview', 'ac380'] },
    { id: 'M11_LOAD', label: 'M11/M12 通风机1', x: 603.9, y: 305.5, r: 4.3, kind: 'motor', branch: 'm11', wireId: 'U11', regions: ['overview', 'ac380'] },
    { id: 'DR22_LOAD', label: 'DR22 预热器2-2', x: 487.3, y: 444.3, w: 10.8, h: 6.8, kind: 'motor', branch: 'dr22', wireId: 'U29', warm: true, regions: ['overview', 'ac380'] },
    { id: 'DR21_LOAD', label: 'DR21 预热器2-1', x: 508.6, y: 444.3, w: 10.8, h: 6.8, kind: 'motor', branch: 'dr21', wireId: 'U28', warm: true, regions: ['overview', 'ac380'] },
    { id: 'M27_LOAD', label: 'M27 压缩机2-2', x: 538.7, y: 445.7, r: 4.3, kind: 'motor', branch: 'm27', wireId: 'U27', regions: ['overview', 'ac380'] },
    { id: 'M26_LOAD', label: 'M26 压缩机2-1', x: 565.9, y: 445.7, r: 4.3, kind: 'motor', branch: 'm26', wireId: 'U26', regions: ['overview', 'ac380'] },
    { id: 'M24_LOAD', label: 'M24 冷凝风机24', x: 606.5, y: 445.7, r: 4.3, kind: 'motor', branch: 'm24', wireId: 'U2', regions: ['overview', 'ac380'] },
    { id: 'M21_LOAD', label: 'M21/M22 通风机2', x: 653.5, y: 445.7, r: 4.3, kind: 'motor', branch: 'm21', wireId: 'U2', regions: ['overview', 'ac380'] },

    // === Row E 底部全部 18 个 DC110V 负载箱 (精确 PDF 矩形框，实时发光 + 可点击设故障) ===
    { id: 'LOAD_CDQ_CTRL', label: '充电机控制', x: 262.9, y: 708.0, w: 10.0, h: 15.0, kind: 'load_box', auxKey: 'cdqCtrl', wireId: '+130', regions: ['overview', 'dc110_load'] },
    { id: 'LOAD_NBQ_CTRL', label: '逆变器控制', x: 275.8, y: 712.5, w: 10.0, h: 15.0, kind: 'load_box', auxKey: 'nbqCtrl', wireId: '+135', regions: ['overview', 'dc110_load'] },
    { id: 'LOAD_HALF_LIGHT', label: '半夜灯', x: 289.7, y: 712.5, w: 13.8, h: 18.1, kind: 'load_box', auxKey: 'halfLight', wireId: '+101', warm: true, regions: ['overview', 'dc110_load'] },
    { id: 'LOAD_FULL_LIGHT', label: '终夜灯', x: 307.9, y: 712.5, w: 13.5, h: 18.1, kind: 'load_box', auxKey: 'fullLight', wireId: '+103', warm: true, regions: ['overview', 'dc110_load'] },
    { id: 'LOAD_CSK', label: '厕所有无人显示 (CSK1/CSK2)', x: 325.0, y: 712.5, w: 23.0, h: 12.0, kind: 'load_box', auxKey: 'toiletDisp', wireId: '+136', warm: true, regions: ['overview', 'dc110_load'] },
    { id: 'LOAD_BOILER_CTRL', label: '开水炉控制', x: 353.2, y: 712.5, w: 9.8, h: 15.0, kind: 'load_box', auxKey: 'boilerCtrl', wireId: '+122', regions: ['overview', 'dc110_load'] },
    { id: 'LOAD_INV1_DC', label: '单相逆变器 (DC110V)', x: 369.6, y: 710.6, w: 8.8, h: 13.4, kind: 'load_box', auxKey: 'inv1', wireId: '+140', regions: ['overview', 'dc110_load'] },
    { id: 'LOAD_TCKZ', label: 'TCKZ / 集便控制', x: 383.4, y: 712.5, w: 12.5, h: 15.0, kind: 'load_box', auxKey: 'tckz', wireId: '+129', regions: ['overview', 'dc110_load'] },
    { id: 'LOAD_CCTV', label: '视频监控装置', x: 407.2, y: 713.4, w: 12.4, h: 15.1, kind: 'load_box', auxKey: 'cctv', wireId: '+189', regions: ['overview', 'dc110_load'] },
    { id: 'LOAD_WLAN', label: '无线局域网控制', x: 427.8, y: 709.4, w: 9.0, h: 13.5, kind: 'load_box', auxKey: 'wlan', wireId: '+160', regions: ['overview', 'dc110_load'] },
    { id: 'LOAD_ALARM_LIGHT', label: '声光指示照明', x: 446.5, y: 726.0, w: 12.5, h: 7.0, kind: 'load_box', auxKey: 'alarmLight', wireId: '+116', warm: true, regions: ['overview', 'dc110_load'] },
    { id: 'LOAD_AXLE_REC', label: '轴报记录仪 (广播电源箱)', x: 461.2, y: 715.4, w: 20.1, h: 17.8, kind: 'load_box', auxKey: 'axleRec', wireId: '+110C', regions: ['overview', 'dc110_load'] },
    { id: 'LOAD_LIGHT_BOX', label: '照明控制箱', x: 531.7, y: 700.9, w: 80.9, h: 39.1, kind: 'load_box', auxKey: 'lightCtrlBox', wireId: '+110C', regions: ['overview', 'dc110_load'] },
    { id: 'LOAD_WASH_LIGHT', label: '洗脸室灯', x: 618.9, y: 725.9, w: 14.0, h: 13.8, kind: 'load_box', auxKey: 'washLight', wireId: '+132', warm: true, regions: ['overview', 'dc110_load'] },
    { id: 'LOAD_EMERG_LIGHT', label: '应急灯', x: 646.5, y: 709.5, w: 6.0, h: 21.0, kind: 'load_box', auxKey: 'emergReady', wireId: '+131', warm: true, regions: ['overview', 'dc110_load'] },
    { id: 'LOAD_MAINT_LIGHT', label: '检修灯', x: 679.0, y: 668.6, r: 2.6, kind: 'load_box', auxKey: 'maintLight', wireId: '+143', warm: true, regions: ['overview', 'dc110_load'] },
    { id: 'LOAD_FHQ', label: 'FHQ 铁科院防滑器', x: 735.5, y: 658.1, w: 15.6, h: 11.0, kind: 'load_box', auxKey: 'fhq', wireId: '+115', regions: ['overview', 'dc110_load'] },
    { id: 'LOAD_SIDE_LIGHT', label: '侧灯插座', x: 906.5, y: 706.5, w: 16.0, h: 11.0, kind: 'load_box', auxKey: 'sideLight', wireId: '+117A', warm: true, regions: ['overview', 'dc110_load'] }
  ];

  // 可点击万用表蓝点测点 (精确对齐原版 CAD 关键端子)
  var CAD_PROBES = [
    { id: '+600', x: 378, y: 74.0, label: '+600', regions: ['overview', 'dc600'] },
    { id: '-600', x: 378, y: 81.2, label: '-600', regions: ['overview', 'dc600'] },
    { id: '+615', x: 341.7, y: 274, label: '+615', regions: ['dc600'] },
    { id: '+616', x: 390.5, y: 274, label: '+616', regions: ['dc600'] },
    { id: 'U3', x: 186, y: 293.2, label: 'U3', regions: ['ac_neutral'] },
    { id: 'V3', x: 186, y: 297.8, label: 'V3', regions: ['ac_neutral'] },
    { id: 'W3', x: 186, y: 302.4, label: 'W3', regions: ['ac_neutral'] },
    { id: 'N3', x: 186, y: 307.0, label: 'N3', regions: ['overview', 'ac_neutral'] },
    { id: 'N7', x: 222, y: 489.9, label: 'N7', regions: ['ac_neutral'] },
    { id: 'U34', x: 222, y: 511.7, label: 'U34', regions: ['ac380', 'ac_neutral'] },
    { id: 'U212', x: 222, y: 455.8, label: 'U212', regions: ['ac_neutral'] },
    { id: 'N212', x: 222, y: 462.1, label: 'N212', regions: ['ac_neutral'] },
    { id: 'U16', x: 511.2, y: 276, label: 'U16', regions: ['ac380'] },
    { id: '198A', x: 572, y: 148.2, label: '198A', regions: ['dc110_ctrl'] },
    { id: '+191', x: 576, y: 97.8, label: '+191', regions: ['dc110_ctrl'] },
    { id: '+112', x: 668, y: 75.1, label: '+112', regions: ['dc110_ctrl'] },
    { id: '-112', x: 648, y: 99.6, label: '-112', regions: ['dc110_ctrl'] },
    { id: '+110', x: 86, y: 618.9, label: '+110', regions: ['dc110_load'] },
    { id: '-110', x: 86, y: 670.9, label: '-110', regions: ['dc110_load'] },
    { id: '+121', x: 350, y: 618.8, label: '+121', regions: ['dc110_load'] },
    { id: '+113', x: 215, y: 644.3, label: '+113', regions: ['dc110_load'] },
    { id: '+111', x: 262, y: 632.0, label: '+111', regions: ['dc110_load'] },
    { id: '-111', x: 215, y: 674.7, label: '-111', regions: ['overview', 'dc110_load'] },
    { id: '+48V1', x: 894, y: 598.2, label: '+48V1', regions: ['dc110_load', 'dc48'] },
    { id: '-48V', x: 894, y: 604.8, label: '-48V', regions: ['dc48'] },
    { id: '+48V3', x: 894, y: 637.5, label: '+48V3', regions: ['dc110_load', 'dc48'] },
    { id: '-48V1', x: 894, y: 642.8, label: '-48V1', regions: ['dc48'] },
    { id: '+24V', x: 700, y: 290.8, label: '+24V', regions: ['dc24'] },
    { id: '-24V', x: 700, y: 296.1, label: '-24V', regions: ['dc24'] },
    { id: '+12V', x: 667.3, y: 311.5, label: '+12V', regions: ['dc12'] },
    { id: '-12V', x: 674.0, y: 311.5, label: '-12V', regions: ['dc12'] },
    { id: 'AGND', x: 681.3, y: 311.5, label: 'AGND', regions: ['dc12'] },
    { id: 'PE', x: 48, y: 745, label: 'PE', regions: ['overview', 'dc110_load'] }
  ];

  TKDG.cadData = {
    VIEWBOX: CAD_VIEWBOX,
    REGIONS: CAD_REGIONS,
    WIRES: CAD_WIRES,
    BREAKERS: CAD_BREAKERS,
    COMPONENTS: CAD_COMPONENTS,
    PROBES: CAD_PROBES
  };
})(typeof window !== 'undefined' ? window : globalThis);
