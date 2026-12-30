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
      title: 'AC380V 三相动力回路 — 逆变器 / 隔离变 / 空调1·2机组 / 开水炉 / 伴热 (原图 1B–5D)',
      vb: '85 160 595 442',
      highlights: []
    },
    ac_neutral: {
      title: 'AC220V 单相交流回路 — 单相逆变器 / 插座CZ / 排风机PFJ / 零线N3 (原图 1C–3D)',
      vb: '110 278 215 228',
      highlights: []
    },
    dc110_ctrl: {
      title: 'DC110V 控制、SA1/SA2/SA3/SA4 切换、KA3/KA4、工况图与 HL1–HL6 (原图 3A–6D)',
      vb: '452 44 430 554',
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
      title: 'DC24V 电源(DY1)、PLC1 / PLC2、接触器梯形图与触摸屏 (原图 3B–8D)',
      vb: '340 44 810 540',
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
    { id: '200', regions: ['overview', 'dc600', 'dc110_ctrl'], pts: [[422.7, 103.3], [429.6, 103.3]], width: 1.3 },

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

    // ==================== 隔离变压器一次侧 U2/V2/W2 与二次侧母线 (问题五: AC380V 含隔离变/U3V3W3/伴热1·2/开水炉) ====================
    { id: 'U2', phase: 'u', regions: ['overview', 'ac380'], pts: [[115.6, 293.3], [122.5, 293.3]], width: 1.3 },
    { id: 'V2', phase: 'v', regions: ['overview', 'ac380'], pts: [[115.6, 297.9], [122.5, 297.9]], width: 1.3 },
    { id: 'W2', phase: 'w', regions: ['overview', 'ac380'], pts: [[115.6, 302.5], [122.5, 302.5]], width: 1.3 },
    { id: 'U2', phase: 'u', regions: ['overview', 'ac380'], pts: [[132.7, 293.3], [135.9, 293.3]], width: 1.3 },
    { id: 'V2', phase: 'v', regions: ['overview', 'ac380'], pts: [[132.7, 297.9], [135.9, 297.9]], width: 1.3 },
    { id: 'W2', phase: 'w', regions: ['overview', 'ac380'], pts: [[132.7, 302.5], [135.9, 302.5]], width: 1.3 },
    { id: 'U3', phase: 'u', regions: ['overview', 'ac380', 'ac_neutral'], pts: [[152.0, 293.2], [199.3, 293.2]], width: 1.35 },
    { id: 'V3', phase: 'v', regions: ['overview', 'ac380', 'ac_neutral'], pts: [[152.0, 297.8], [199.3, 297.8]], width: 1.35 },
    { id: 'W3', phase: 'w', regions: ['overview', 'ac380', 'ac_neutral'], pts: [[152.0, 302.4], [199.3, 302.4]], width: 1.35 },
    { id: 'N3', regions: ['overview', 'ac380', 'ac_neutral'], pts: [[138.6, 307.0], [199.3, 307.0]], width: 1.65 },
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
    // 电开水炉 (仅 overview / ac380，不在 ac_neutral 工作)
    { id: 'U34', phase: 'u', regions: ['overview', 'ac380'], pts: [[186.4, 511.7], [199.0, 511.7]], width: 1.3 },
    { id: 'U34', phase: 'u', regions: ['overview', 'ac380'], pts: [[208.9, 511.7], [243.7, 511.7]], width: 1.3 },
    { id: 'U2', phase: 'u', regions: ['overview', 'ac380'], pts: [[251.9, 511.7], [266.8, 511.7]], width: 1.2 },
    { id: 'V34', phase: 'v', regions: ['overview', 'ac380'], pts: [[186.4, 517.2], [199.0, 517.2]], width: 1.3 },
    { id: 'V34', phase: 'v', regions: ['overview', 'ac380'], pts: [[208.9, 517.2], [243.7, 517.2]], width: 1.3 },
    { id: 'V2', phase: 'v', regions: ['overview', 'ac380'], pts: [[251.9, 517.2], [266.6, 517.2]], width: 1.2 },
    { id: 'W34', phase: 'w', regions: ['overview', 'ac380'], pts: [[186.4, 523.1], [199.0, 523.1]], width: 1.3 },
    { id: 'W34', phase: 'w', regions: ['overview', 'ac380'], pts: [[208.9, 523.1], [243.7, 523.1]], width: 1.3 },
    { id: 'W2', phase: 'w', regions: ['overview', 'ac380'], pts: [[251.9, 523.1], [266.6, 523.1]], width: 1.2 },
    // 集便伴热1 (仅 overview / ac380，不在 ac_neutral 工作)
    { id: 'U31', phase: 'u', regions: ['overview', 'ac380'], pts: [[180.7, 536.8], [198.9, 536.8]], width: 1.25 },
    { id: 'U31', phase: 'u', regions: ['overview', 'ac380'], pts: [[208.8, 536.8], [256.7, 536.8]], width: 1.25 },
    { id: 'U3', phase: 'u', regions: ['overview', 'ac380'], pts: [[266.5, 536.8], [291.2, 536.8]], width: 1.2 },
    { id: 'V31', phase: 'v', regions: ['overview', 'ac380'], pts: [[180.7, 544.0], [198.9, 544.0]], width: 1.25 },
    { id: 'V31', phase: 'v', regions: ['overview', 'ac380'], pts: [[208.8, 544.0], [256.7, 544.0]], width: 1.25 },
    { id: 'V3', phase: 'v', regions: ['overview', 'ac380'], pts: [[266.5, 544.0], [291.2, 544.0]], width: 1.2 },
    { id: 'W31', phase: 'w', regions: ['overview', 'ac380'], pts: [[180.7, 550.8], [198.9, 550.8]], width: 1.25 },
    { id: 'W31', phase: 'w', regions: ['overview', 'ac380'], pts: [[208.8, 550.8], [256.7, 550.8]], width: 1.25 },
    { id: 'W3', phase: 'w', regions: ['overview', 'ac380'], pts: [[266.5, 550.8], [291.2, 550.8]], width: 1.2 },
    { id: 'N31', regions: ['overview', 'ac380'], pts: [[180.7, 556.8], [198.9, 556.8]], width: 1.55 },
    { id: 'N31', regions: ['overview', 'ac380'], pts: [[208.8, 556.8], [256.7, 556.8]], width: 1.55 },
    { id: 'N3', regions: ['overview', 'ac380'], pts: [[266.5, 556.8], [291.2, 556.8]], width: 1.35 },
    // 集便伴热2 (仅 overview / ac380，不在 ac_neutral 工作)
    { id: 'U32', phase: 'u', regions: ['overview', 'ac380'], pts: [[180.7, 568.7], [198.9, 568.7]], width: 1.25 },
    { id: 'U32', phase: 'u', regions: ['overview', 'ac380'], pts: [[208.8, 568.7], [256.7, 568.7]], width: 1.25 },
    { id: 'U3', phase: 'u', regions: ['overview', 'ac380'], pts: [[266.5, 568.7], [291.2, 568.7]], width: 1.2 },
    { id: 'V32', phase: 'v', regions: ['overview', 'ac380'], pts: [[180.7, 575.9], [198.9, 575.9]], width: 1.25 },
    { id: 'V32', phase: 'v', regions: ['overview', 'ac380'], pts: [[208.8, 575.9], [256.7, 575.9]], width: 1.25 },
    { id: 'V3', phase: 'v', regions: ['overview', 'ac380'], pts: [[266.5, 575.9], [291.2, 575.9]], width: 1.2 },
    { id: 'W32', phase: 'w', regions: ['overview', 'ac380'], pts: [[180.7, 582.6], [198.9, 582.6]], width: 1.25 },
    { id: 'W32', phase: 'w', regions: ['overview', 'ac380'], pts: [[208.8, 582.6], [256.7, 582.6]], width: 1.25 },
    { id: 'W3', phase: 'w', regions: ['overview', 'ac380'], pts: [[266.5, 582.6], [291.2, 582.6]], width: 1.2 },
    { id: 'N32', regions: ['overview', 'ac380'], pts: [[180.7, 588.6], [198.9, 588.6]], width: 1.55 },
    { id: 'N32', regions: ['overview', 'ac380'], pts: [[208.8, 588.6], [256.7, 588.6]], width: 1.55 },
    { id: 'N3', regions: ['overview', 'ac380'], pts: [[266.5, 588.6], [291.2, 588.6]], width: 1.35 },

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
    { id: '-111', regions: ['overview', 'dc24', 'dc12'], pts: [[624.7, 296.1], [656.0, 296.1]], width: 1.35 },
    { id: '+24V', regions: ['overview', 'dc24'], pts: [[693.8, 290.8], [705, 290.8]], width: 1.45 },
    { id: '-24V', regions: ['overview', 'dc24'], pts: [[693.8, 296.1], [705, 296.1]], width: 1.45 },
    { id: '+12V', regions: ['overview', 'dc12'], pts: [[667.3, 305.7], [667.3, 311.0]], width: 1.4 },
    { id: '-12V', regions: ['overview', 'dc12'], pts: [[674.0, 305.7], [674.0, 311.0]], width: 1.4 },
    { id: 'AGND', regions: ['overview', 'dc12'], pts: [[674.0, 305.7], [681.2, 308.3], [681.2, 311.0]], width: 1.4 },

    // ==================== Row E: DC110V 水平母线 (含问题九中间+110进线 y=644.3) ====================
    { id: '+110', regions: ['overview', 'dc110_load'], pts: [[55.0, 618.9], [115.9, 618.9]], width: 1.7 },
    { id: '+110', regions: ['overview', 'dc110_load'], pts: [[55.0, 644.3], [115.9, 644.3]], width: 1.7 },
    { id: '-110', regions: ['overview', 'dc110_load'], pts: [[55.3, 670.9], [115.9, 670.9]], width: 1.7 },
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
    // Q9 半夜灯 (+102 上段 / KM5后 +101 / -101)
    { id: '+102', regions: ['overview', 'dc110_load'], pts: [[293.9, 618.8], [293.9, 646.8]], width: 1.2 },
    { id: '+102', regions: ['overview', 'dc110_load'], pts: [[293.9, 654.4], [293.9, 666.3]], width: 1.2 },
    { id: '+101', regions: ['overview', 'dc110_load'], pts: [[293.9, 669.8], [293.9, 685.8]], width: 1.2 },
    { id: '+101', regions: ['overview', 'dc110_load'], pts: [[293.9, 693.5], [293.9, 699.7]], width: 1.2 },
    { id: '+101', regions: ['overview', 'dc110_load'], pts: [[293.9, 703.0], [293.9, 713.4]], width: 1.2 },
    { id: '+101', regions: ['overview', 'dc110_load'], pts: [[290.9, 713.4], [290.9, 699.8], [299.5, 699.8], [299.6, 713.4]], width: 0.95 },
    { id: '-101', regions: ['overview', 'dc110_load'], pts: [[302.5, 637.5], [302.5, 646.8]], width: 1.1 },
    { id: '-101', regions: ['overview', 'dc110_load'], pts: [[302.5, 654.4], [302.5, 685.8]], width: 1.1 },
    { id: '-101', regions: ['overview', 'dc110_load'], pts: [[302.5, 693.5], [302.5, 713.4]], width: 1.1 },
    // Q10 终夜灯 (+104 上段 / KM6后 +103 / -103)
    { id: '+104', regions: ['overview', 'dc110_load'], pts: [[312.0, 618.8], [312.0, 646.8]], width: 1.2 },
    { id: '+104', regions: ['overview', 'dc110_load'], pts: [[312.0, 654.4], [312.0, 666.3]], width: 1.2 },
    { id: '+103', regions: ['overview', 'dc110_load'], pts: [[312.0, 669.9], [312.0, 685.8]], width: 1.2 },
    { id: '+103', regions: ['overview', 'dc110_load'], pts: [[312.0, 693.5], [312.0, 699.7]], width: 1.2 },
    { id: '+103', regions: ['overview', 'dc110_load'], pts: [[312.0, 703.0], [312.0, 713.4]], width: 1.2 },
    { id: '+103', regions: ['overview', 'dc110_load'], pts: [[309.1, 713.4], [309.1, 699.8], [317.1, 699.8], [317.2, 713.4]], width: 0.95 },
    { id: '-103', regions: ['overview', 'dc110_load'], pts: [[320.1, 637.5], [320.1, 646.8]], width: 1.1 },
    { id: '-103', regions: ['overview', 'dc110_load'], pts: [[320.1, 654.4], [320.1, 685.8]], width: 1.1 },
    { id: '-103', regions: ['overview', 'dc110_load'], pts: [[320.1, 693.5], [320.1, 713.4]], width: 1.1 },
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
    // FU18 轴报记录仪/照明控制箱 (+110C / -110)
    { id: '+110C', regions: ['overview', 'dc110_load'], pts: [[548.1, 645.2], [548.1, 657.0]], width: 1.2 },
    { id: '+110C', regions: ['overview', 'dc110_load'], pts: [[548.1, 668.5], [548.1, 685.0]], width: 1.2 },
    { id: '+110C', regions: ['overview', 'dc110_load'], pts: [[548.2, 693.4], [548.2, 705.0]], width: 1.2 },
    { id: '-110', regions: ['overview', 'dc110_load'], pts: [[556.9, 645.2], [556.9, 685.0]], width: 1.1 },
    { id: '-110', regions: ['overview', 'dc110_load'], pts: [[556.9, 693.4], [556.9, 705.0]], width: 1.1 },
    // Q32 洗脸室灯 (+132 / -111)
    { id: '+132', regions: ['overview', 'dc110_load'], pts: [[623.8, 624.1], [623.8, 667.3]], width: 1.2 },
    { id: '+132', regions: ['overview', 'dc110_load'], pts: [[623.8, 672.0], [623.8, 684.8]], width: 1.2 },
    { id: '+132', regions: ['overview', 'dc110_load'], pts: [[623.8, 694.4], [623.8, 725.8]], width: 1.2 },
    { id: '-111', regions: ['overview', 'dc110_load'], pts: [[628.3, 637.5], [628.3, 684.8]], width: 1.1 },
    { id: '-111', regions: ['overview', 'dc110_load'], pts: [[628.3, 694.4], [628.3, 725.8]], width: 1.1 },
    // Q31 应急灯 (+108 KM7上口 / +131 KM7下口 / -111)
    { id: '+108', regions: ['overview', 'dc110_load'], pts: [[647.9, 624.1], [647.9, 643.8]], width: 1.2 },
    { id: '+108', regions: ['overview', 'dc110_load'], pts: [[647.9, 648.2], [647.9, 668.7]], width: 1.2 },
    { id: '+131', regions: ['overview', 'dc110_load'], pts: [[647.6, 671.9], [647.6, 685.8]], width: 1.2 },
    { id: '+131', regions: ['overview', 'dc110_load'], pts: [[647.6, 693.4], [647.6, 709.4]], width: 1.2 },
    { id: '-111', regions: ['overview', 'dc110_load'], pts: [[651.7, 637.5], [651.7, 685.8]], width: 1.1 },
    { id: '-111', regions: ['overview', 'dc110_load'], pts: [[651.6, 693.4], [651.6, 710.4]], width: 1.1 },
    // Q43 检修灯 (+143 / -111)
    { id: '+143', regions: ['overview', 'dc110_load'], pts: [[676.8, 624.2], [676.8, 645.3]], width: 1.2 },
    { id: '+143', regions: ['overview', 'dc110_load'], pts: [[676.7, 649.5], [676.7, 668.6]], width: 1.2 },
    { id: '-111', regions: ['overview', 'dc110_load'], pts: [[681.3, 637.5], [681.2, 668.6]], width: 1.1 },
    // FU13 / FU14 防滑器 FHQ (+115 / -115)
    { id: '+115', regions: ['overview', 'dc110_load'], pts: [[740.4, 629.7], [740.4, 641.0]], width: 1.2 },
    { id: '+115', regions: ['overview', 'dc110_load'], pts: [[740.4, 649.0], [740.4, 658.0]], width: 1.2 },
    { id: '-115', regions: ['overview', 'dc110_load'], pts: [[746.1, 630.2], [746.1, 641.0]], width: 1.15 },
    { id: '-115', regions: ['overview', 'dc110_load'], pts: [[746.1, 649.0], [746.1, 658.0]], width: 1.15 },
    // Q12 侧灯电源 (+117A)
    { id: '+117A', regions: ['overview', 'dc110_load'], pts: [[951.9, 629.6], [951.9, 636.3]], width: 1.2 },
    { id: '+117A', regions: ['overview', 'dc110_load'], pts: [[951.7, 641.2], [951.7, 686.5]], width: 1.2 },
    { id: '+117A', regions: ['overview', 'dc110_load'], pts: [[951.7, 694.8], [951.7, 709.4]], width: 1.2 },

    // ==================== DC48V (DY2 / DY3，含竖向下落到尾灯/列尾/侧灯/电话插座) ====================
    { id: '+113', regions: ['overview', 'dc110_load', 'dc48'], pts: [[767.2, 598.2], [767.2, 637.5]], width: 1.2 },
    { id: '-111', regions: ['overview', 'dc110_load', 'dc48'], pts: [[761.7, 604.8], [761.7, 644.5]], width: 1.15 },
    { id: '-111', regions: ['overview', 'dc110_load', 'dc48'], pts: [[761.7, 644.5], [800.3, 644.5]], width: 1.15 },
    { id: '+148', regions: ['overview', 'dc110_load', 'dc48'], pts: [[786.0, 598.2], [801.6, 598.2]], width: 1.45 },
    { id: '+48V1', regions: ['overview', 'dc110_load', 'dc48'], pts: [[848.0, 598.2], [917.5, 598.2]], width: 1.55 },
    { id: '+48V1', regions: ['overview', 'dc110_load', 'dc48'], pts: [[917.5, 598.2], [917.5, 686.4]], width: 1.15 },
    { id: '+48V1', regions: ['overview', 'dc110_load', 'dc48'], pts: [[917.5, 695.1], [917.5, 708.0]], width: 1.15 },
    { id: '+48V1', regions: ['overview', 'dc110_load', 'dc48'], pts: [[917.5, 667.0], [928.0, 667.0], [928.0, 686.4]], width: 1.0 },
    { id: '+48V1', regions: ['overview', 'dc110_load', 'dc48'], pts: [[928.0, 695.1], [928.0, 711.7]], width: 1.0 },
    { id: '-48V', regions: ['overview', 'dc110_load', 'dc48'], pts: [[848.0, 604.8], [910.9, 604.8]], width: 1.45 },
    { id: '-48V', regions: ['overview', 'dc110_load', 'dc48'], pts: [[910.9, 604.8], [910.9, 686.4]], width: 1.1 },
    { id: '-48V', regions: ['overview', 'dc110_load', 'dc48'], pts: [[910.9, 695.1], [910.9, 708.0]], width: 1.1 },
    { id: '-48V', regions: ['overview', 'dc110_load', 'dc48'], pts: [[910.9, 672.4], [933.1, 672.4], [933.1, 686.3]], width: 1.0 },
    { id: '-48V', regions: ['overview', 'dc110_load', 'dc48'], pts: [[933.1, 695.1], [933.1, 713.6]], width: 1.0 },
    { id: '+158', regions: ['overview', 'dc110_load', 'dc48'], pts: [[783.6, 637.6], [800.3, 637.6]], width: 1.45 },
    { id: '+48V3', regions: ['overview', 'dc110_load', 'dc48'], pts: [[849.1, 637.5], [900.6, 637.5]], width: 1.55 },
    { id: '+48V3', regions: ['overview', 'dc110_load', 'dc48'], pts: [[900.6, 637.5], [900.6, 686.3]], width: 1.15 },
    { id: '+48V3', regions: ['overview', 'dc110_load', 'dc48'], pts: [[900.6, 695.1], [900.6, 708.1]], width: 1.15 },
    { id: '-48V1', regions: ['overview', 'dc110_load', 'dc48'], pts: [[849.1, 642.8], [895.3, 642.8]], width: 1.45 },
    { id: '-48V1', regions: ['overview', 'dc110_load', 'dc48'], pts: [[895.3, 642.8], [895.3, 686.3]], width: 1.1 },
    { id: '-48V1', regions: ['overview', 'dc110_load', 'dc48'], pts: [[895.3, 695.1], [895.3, 714.3]], width: 1.1 },

    // ==================== 左侧动力右侧走线 (NBQ1/2→JK9/10, 隔离变二次, 单相逆变器→Q8→CZ) ====================
    { id: 'U1', phase: 'u', regions: ['overview', 'dc600', 'ac380'], pts: [[208.3, 177.7], [284.1, 177.7], [284.1, 196.1]], width: 1.1 },
    { id: 'V1', phase: 'v', regions: ['overview', 'dc600', 'ac380'], pts: [[208.4, 183.4], [280.9, 183.4], [280.9, 196.1]], width: 1.1 },
    { id: 'W1', phase: 'w', regions: ['overview', 'dc600', 'ac380'], pts: [[208.3, 188.9], [277.7, 188.9], [277.7, 196.1]], width: 1.1 },
    { id: 'U2', phase: 'u', regions: ['overview', 'dc600', 'ac380'], pts: [[208.3, 248.5], [272.7, 248.5], [272.8, 242.4]], width: 1.1 },
    { id: 'V2', phase: 'v', regions: ['overview', 'dc600', 'ac380'], pts: [[208.3, 254.3], [275.6, 254.3], [275.7, 242.4]], width: 1.1 },
    { id: 'W2', phase: 'w', regions: ['overview', 'dc600', 'ac380'], pts: [[208.3, 259.7], [278.3, 259.7], [278.4, 242.4]], width: 1.1 },
    { id: 'U3', phase: 'u', regions: ['overview', 'ac380', 'ac_neutral'], pts: [[208.4, 293.2], [222.0, 293.2]], width: 1.25 },
    { id: 'V3', phase: 'v', regions: ['overview', 'ac380', 'ac_neutral'], pts: [[208.4, 297.8], [222.0, 297.8]], width: 1.25 },
    { id: 'W3', phase: 'w', regions: ['overview', 'ac380', 'ac_neutral'], pts: [[208.4, 302.4], [222.0, 302.4]], width: 1.25 },
    { id: 'N3', regions: ['overview', 'ac380', 'ac_neutral'], pts: [[208.4, 307.0], [222.0, 307.0]], width: 1.45 },
    { id: 'U210', regions: ['overview', 'ac_neutral'], pts: [[207.9, 419.2], [277.3, 419.2], [277.3, 455.8], [262.6, 455.8]], width: 1.15 },
    { id: 'N210', regions: ['overview', 'ac_neutral'], pts: [[207.9, 423.0], [281.0, 423.0], [281.0, 462.1], [262.5, 462.1]], width: 1.15 },
    { id: 'U212', regions: ['overview', 'ac_neutral'], pts: [[244.1, 443.7], [244.1, 455.7]], width: 1.1 },
    { id: 'N212', regions: ['overview', 'ac_neutral'], pts: [[240.1, 443.7], [240.1, 462.0]], width: 1.1 }
  ];

  // === 空调机组1 全7条支路完整三相 (U/V/W) 竖向导线 (精确对齐 PDF) ===
  add3PhaseVert(CAD_WIRES, [551.4, 556.9, 562.2], 188.3, 204.4, 'U1', 'q11', 1.2, ['U1', 'V1', 'W1']);
  add3PhaseVert(CAD_WIRES, [551.4, 556.9, 562.2], 209.2, 235.6, 'U1', 'q11', 1.2, ['U1', 'V1', 'W1']);
  add3PhaseVert(CAD_WIRES, [439.1, 443.4, 447.7], [218.7, 224.1, 229.5], 243.8, 'U1', 'q11', 1.15, ['U1', 'V1', 'W1']);
  add3PhaseVert(CAD_WIRES, [439.1, 443.4, 447.7], 247.1, 265.0, 'U1', 'q14Pre', 1.15, ['U1', 'V1', 'W1']);
  add3PhaseVert(CAD_WIRES, [439.1, 443.4, 447.7], 268.4, 285.0, 'U19', 'dr12', 1.15);
  add3PhaseVert(CAD_WIRES, [460.3, 464.7, 469.0], [218.7, 224.1, 229.5], 243.8, 'U1', 'q11', 1.15, ['U1', 'V1', 'W1']);
  add3PhaseVert(CAD_WIRES, [460.3, 464.7, 469.0], 247.1, 265.0, 'U1', 'q13Pre', 1.15, ['U1', 'V1', 'W1']);
  add3PhaseVert(CAD_WIRES, [460.3, 464.7, 469.0], 268.4, 285.0, 'U18', 'dr11', 1.15);
  add3PhaseVert(CAD_WIRES, [484.1, 489.4, 494.8], [218.7, 224.1, 229.5], 242.8, 'U1', 'q11', 1.15, ['U1', 'V1', 'W1']);
  add3PhaseVert(CAD_WIRES, [484.1, 489.4, 494.8], 247.0, 284.2, 'U17', 'm17', 1.2);
  add3PhaseVert(CAD_WIRES, [511.2, 516.6, 522.0], [218.7, 224.1, 229.5], 242.8, 'U1', 'q11', 1.15, ['U1', 'V1', 'W1']);
  add3PhaseVert(CAD_WIRES, [511.2, 516.6, 522.0], 246.9, 284.2, 'U16', 'm16', 1.25, ['U16', 'V16', 'W16']);
  add3PhaseVert(CAD_WIRES, [551.4, 556.9, 562.2], 240.1, 284.2, 'U14', 'm14', 1.2);
  add3PhaseVert(CAD_WIRES, [579.6, 584.8, 589.8], [218.7, 224.1, 229.5], 235.6, 'U1', 'q11', 1.15, ['U1', 'V1', 'W1']);
  add3PhaseVert(CAD_WIRES, [579.1, 584.4, 589.8], 239.8, 284.2, 'U12', 'm12Strong', 1.15);
  add3PhaseVert(CAD_WIRES, [598.5, 603.9, 609.2], [218.7, 224.1, 229.5], 235.6, 'U1', 'q11', 1.15, ['U1', 'V1', 'W1']);
  add3PhaseVert(CAD_WIRES, [598.5, 603.9, 609.2], 239.8, 284.2, 'U11', 'm11Weak', 1.15);

  // === 空调机组2 全7条支路完整三相 (U/V/W) 竖向导线 (精确对齐 PDF) ===
  add3PhaseVert(CAD_WIRES, [601.1, 606.5, 611.9], 323.8, 344.5, 'U2', 'q21', 1.2, ['U2', 'V2', 'W2']);
  add3PhaseVert(CAD_WIRES, [601.1, 606.5, 611.9], 349.4, 375.8, 'U2', 'q21', 1.2, ['U2', 'V2', 'W2']);
  add3PhaseVert(CAD_WIRES, [488.4, 492.7, 497.0], [358.9, 364.3, 369.6], 384.1, 'U2', 'q21', 1.15, ['U2', 'V2', 'W2']);
  add3PhaseVert(CAD_WIRES, [488.4, 492.7, 497.0], 387.4, 405.3, 'U2', 'q24Pre', 1.15, ['U2', 'V2', 'W2']);
  add3PhaseVert(CAD_WIRES, [488.4, 492.7, 497.0], 408.6, 425.1, 'U29', 'dr22', 1.15);
  add3PhaseVert(CAD_WIRES, [509.6, 513.9, 518.3], [358.9, 364.3, 369.6], 384.1, 'U2', 'q21', 1.15, ['U2', 'V2', 'W2']);
  add3PhaseVert(CAD_WIRES, [509.6, 513.9, 518.3], 387.4, 405.3, 'U2', 'q23Pre', 1.15, ['U2', 'V2', 'W2']);
  add3PhaseVert(CAD_WIRES, [509.6, 513.9, 518.3], 408.6, 425.1, 'U28', 'dr21', 1.15);
  add3PhaseVert(CAD_WIRES, [533.3, 538.7, 544.1], [358.9, 364.3, 369.6], 383.1, 'U2', 'q21', 1.15, ['U2', 'V2', 'W2']);
  add3PhaseVert(CAD_WIRES, [533.3, 538.7, 544.1], 387.2, 424.5, 'U27', 'm27', 1.2);
  add3PhaseVert(CAD_WIRES, [560.5, 565.9, 571.3], [358.9, 364.3, 369.6], 383.1, 'U2', 'q21', 1.15, ['U2', 'V2', 'W2']);
  add3PhaseVert(CAD_WIRES, [560.5, 565.9, 571.3], 387.1, 424.5, 'U26', 'm26', 1.25);
  add3PhaseVert(CAD_WIRES, [601.1, 606.5, 611.9], 380.3, 424.5, 'U2', 'm24', 1.2);
  add3PhaseVert(CAD_WIRES, [629.2, 634.5, 639.5], [358.9, 364.3, 369.6], 375.8, 'U2', 'q21', 1.15, ['U2', 'V2', 'W2']);
  add3PhaseVert(CAD_WIRES, [628.7, 634.0, 639.5], 379.9, 424.5, 'U2', 'm22Strong', 1.15);
  add3PhaseVert(CAD_WIRES, [648.2, 653.5, 658.9], [358.9, 364.3, 369.6], 375.8, 'U2', 'q21', 1.15, ['U2', 'V2', 'W2']);
  add3PhaseVert(CAD_WIRES, [648.2, 653.5, 658.9], 379.9, 424.5, 'U2', 'm21Weak', 1.15);

  // === 空调机组1 端子排下方电机/预热器引线 (精确对齐 PDF) ===
  add3PhaseVert(CAD_WIRES, [439.1, 443.4, 447.7], 291.1, 294.2, 'U19', 'dr12', 1.05);
  add3PhaseVert(CAD_WIRES, [439.1, 443.4, 447.7], 301.9, 304.0, 'U19', 'dr12', 1.05);
  add3PhaseVert(CAD_WIRES, [460.3, 464.7, 469.0], 291.1, 294.2, 'U18', 'dr11', 1.05);
  add3PhaseVert(CAD_WIRES, [460.3, 464.7, 469.0], 301.9, 304.0, 'U18', 'dr11', 1.05);
  CAD_WIRES.push(
    { id: 'U17', phase: 'u', branch: 'm17', regions: ['overview', 'ac380'], pts: [[484.1, 292.8], [484.1, 300.5], [486.6, 302.8]], width: 1.05 },
    { id: 'U17', phase: 'v', branch: 'm17', regions: ['overview', 'ac380'], pts: [[489.4, 292.8], [489.4, 301.2]], width: 1.05 },
    { id: 'U17', phase: 'w', branch: 'm17', regions: ['overview', 'ac380'], pts: [[494.8, 292.8], [494.8, 300.5], [492.3, 302.8]], width: 1.05 },
    { id: 'U16', phase: 'u', branch: 'm16', regions: ['overview', 'ac380'], pts: [[511.2, 292.8], [511.2, 300.5], [513.7, 302.8]], width: 1.05 },
    { id: 'V16', phase: 'v', branch: 'm16', regions: ['overview', 'ac380'], pts: [[516.6, 292.8], [516.6, 301.2]], width: 1.05 },
    { id: 'W16', phase: 'w', branch: 'm16', regions: ['overview', 'ac380'], pts: [[522.0, 292.8], [522.0, 300.5], [519.5, 302.8]], width: 1.05 },
    { id: 'U14', phase: 'u', branch: 'm14', regions: ['overview', 'ac380'], pts: [[551.4, 292.8], [551.4, 300.5], [553.9, 302.8]], width: 1.05 },
    { id: 'U14', phase: 'v', branch: 'm14', regions: ['overview', 'ac380'], pts: [[556.9, 292.8], [556.9, 301.2]], width: 1.05 },
    { id: 'U14', phase: 'w', branch: 'm14', regions: ['overview', 'ac380'], pts: [[562.2, 292.8], [562.2, 300.5], [559.7, 302.8]], width: 1.05 },
    { id: 'U12', phase: 'u', branch: 'm12Strong', regions: ['overview', 'ac380'], pts: [[579.1, 292.8], [579.1, 308.7], [598.0, 308.7], [600.2, 307.6]], width: 1.05 },
    { id: 'U12', phase: 'v', branch: 'm12Strong', regions: ['overview', 'ac380'], pts: [[584.4, 292.8], [584.4, 305.8], [599.6, 305.8]], width: 1.05 },
    { id: 'U12', phase: 'w', branch: 'm12Strong', regions: ['overview', 'ac380'], pts: [[589.8, 292.8], [589.8, 303.2], [598.0, 303.2], [599.9, 304.2]], width: 1.05 },
    { id: 'U11', phase: 'u', branch: 'm11Weak', regions: ['overview', 'ac380'], pts: [[598.5, 292.8], [598.5, 300.5], [601.0, 302.8]], width: 1.05 },
    { id: 'U11', phase: 'v', branch: 'm11Weak', regions: ['overview', 'ac380'], pts: [[603.9, 292.8], [603.9, 301.2]], width: 1.05 },
    { id: 'U11', phase: 'w', branch: 'm11Weak', regions: ['overview', 'ac380'], pts: [[609.2, 292.8], [609.2, 300.5], [606.7, 302.8]], width: 1.05 }
  );

  // === 空调机组2 端子排下方电机/预热器引线 (精确对齐 PDF) ===
  add3PhaseVert(CAD_WIRES, [488.4, 492.7, 497.0], 431.2, 434.4, 'U29', 'dr22', 1.05);
  add3PhaseVert(CAD_WIRES, [488.4, 492.7, 497.0], 442.1, 444.2, 'U29', 'dr22', 1.05);
  add3PhaseVert(CAD_WIRES, [509.6, 513.9, 518.3], 431.2, 434.4, 'U28', 'dr21', 1.05);
  add3PhaseVert(CAD_WIRES, [509.6, 513.9, 518.3], 442.1, 444.2, 'U28', 'dr21', 1.05);
  CAD_WIRES.push(
    { id: 'U27', phase: 'u', branch: 'm27', regions: ['overview', 'ac380'], pts: [[533.3, 433.0], [533.3, 440.7], [535.8, 443.0]], width: 1.05 },
    { id: 'U27', phase: 'v', branch: 'm27', regions: ['overview', 'ac380'], pts: [[538.7, 433.0], [538.7, 441.4]], width: 1.05 },
    { id: 'U27', phase: 'w', branch: 'm27', regions: ['overview', 'ac380'], pts: [[544.1, 433.0], [544.1, 440.7], [541.6, 443.0]], width: 1.05 },
    { id: 'U26', phase: 'u', branch: 'm26', regions: ['overview', 'ac380'], pts: [[560.5, 433.0], [560.5, 440.7], [563.0, 443.0]], width: 1.05 },
    { id: 'U26', phase: 'v', branch: 'm26', regions: ['overview', 'ac380'], pts: [[565.9, 433.0], [565.9, 441.4]], width: 1.05 },
    { id: 'U26', phase: 'w', branch: 'm26', regions: ['overview', 'ac380'], pts: [[571.3, 433.0], [571.3, 440.7], [568.8, 443.0]], width: 1.05 },
    { id: 'U2', phase: 'u', branch: 'm24', regions: ['overview', 'ac380'], pts: [[601.1, 433.0], [601.1, 440.7], [603.6, 443.0]], width: 1.05 },
    { id: 'V2', phase: 'v', branch: 'm24', regions: ['overview', 'ac380'], pts: [[606.5, 433.0], [606.5, 441.4]], width: 1.05 },
    { id: 'W2', phase: 'w', branch: 'm24', regions: ['overview', 'ac380'], pts: [[611.9, 433.0], [611.9, 440.7], [609.4, 443.0]], width: 1.05 },
    { id: 'U2', phase: 'u', branch: 'm22Strong', regions: ['overview', 'ac380'], pts: [[628.7, 433.0], [628.7, 448.9], [647.6, 448.9], [649.8, 447.8]], width: 1.05 },
    { id: 'V2', phase: 'v', branch: 'm22Strong', regions: ['overview', 'ac380'], pts: [[634.0, 433.0], [634.0, 446.0], [649.3, 446.0]], width: 1.05 },
    { id: 'W2', phase: 'w', branch: 'm22Strong', regions: ['overview', 'ac380'], pts: [[639.5, 433.0], [639.5, 443.4], [647.6, 443.4], [649.6, 444.4]], width: 1.05 },
    { id: 'U2', phase: 'u', branch: 'm21Weak', regions: ['overview', 'ac380'], pts: [[648.2, 433.0], [648.2, 440.7], [650.7, 443.0]], width: 1.05 },
    { id: 'V2', phase: 'v', branch: 'm21Weak', regions: ['overview', 'ac380'], pts: [[653.5, 433.0], [653.5, 441.4]], width: 1.05 },
    { id: 'W2', phase: 'w', branch: 'm21Weak', regions: ['overview', 'ac380'], pts: [[658.9, 433.0], [658.9, 440.7], [656.4, 443.0]], width: 1.05 }
  );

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
    { id: 'Q6', x: 247, y: 516, w: 11, h: 16, regions: ['overview', 'ac380'] },
    { id: 'Q17', x: 263, y: 547, w: 12, h: 24, regions: ['overview', 'ac380'] },
    { id: 'Q22', x: 263, y: 578, w: 12, h: 24, regions: ['overview', 'ac380'] },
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
    { id: 'Q36', x: 265.3, y: 650.4, w: 7, h: 8, regions: ['overview', 'dc110_load'] },
    { id: 'Q35', x: 278.2, y: 650.4, w: 7, h: 8, regions: ['overview', 'dc110_load'] },
    { id: 'Q9', x: 297.6, y: 650.7, w: 12, h: 8, regions: ['overview', 'dc110_load'] },
    { id: 'Q10', x: 315.4, y: 650.7, w: 12, h: 8, regions: ['overview', 'dc110_load'] },
    { id: 'Q45', x: 330.0, y: 649.5, w: 7, h: 8, regions: ['overview', 'dc110_load'] },
    { id: 'Q37', x: 357.5, y: 650.5, w: 9, h: 8, regions: ['overview', 'dc110_load'] },
    { id: 'Q38', x: 373.4, y: 655.1, w: 9, h: 8, regions: ['overview', 'dc110_load'] },
    { id: 'Q29', x: 387.0, y: 664.8, w: 7, h: 8, regions: ['overview', 'dc110_load'] },
    { id: 'Q89', x: 413.1, y: 665.8, w: 9, h: 8, regions: ['overview', 'dc110_load'] },
    { id: 'Q55', x: 428.9, y: 653.9, w: 7, h: 8, regions: ['overview', 'dc110_load'] },
    { id: 'FU12', x: 475.0, y: 650.8, w: 5.0, h: 8.0, regions: ['overview', 'dc110_load'] },
    { id: 'FU18', x: 548.1, y: 662.9, w: 5.0, h: 8.0, regions: ['overview', 'dc110_load'] },
    { id: 'Q32', x: 622.9, y: 669.6, w: 7, h: 8, regions: ['overview', 'dc110_load'] },
    { id: 'Q31', x: 647.0, y: 646.0, w: 7, h: 8, regions: ['overview', 'dc110_load'] },
    { id: 'Q43', x: 675.9, y: 647.4, w: 7, h: 8, regions: ['overview', 'dc110_load'] },
    { id: 'FU13', x: 740.4, y: 645.0, w: 5.0, h: 8.0, regions: ['overview', 'dc110_load'] },
    { id: 'FU14', x: 746.1, y: 645.0, w: 5.0, h: 8.0, regions: ['overview', 'dc110_load'] },
    { id: 'FU15', x: 781.5, y: 598.2, w: 9.0, h: 4.5, regions: ['overview', 'dc110_load', 'dc48'] },
    { id: 'FU11', x: 868.8, y: 598.2, w: 9.0, h: 4.5, regions: ['overview', 'dc110_load', 'dc48'] },
    { id: 'FU24', x: 779.1, y: 637.6, w: 9.0, h: 4.5, regions: ['overview', 'dc110_load', 'dc48'] },
    { id: 'FU25', x: 870.0, y: 637.5, w: 9.0, h: 4.5, regions: ['overview', 'dc110_load', 'dc48'] },
    { id: 'Q12', x: 954.4, y: 638.8, w: 11, h: 7, regions: ['overview', 'dc110_load'] }
  ];

  // 动态发光/可点击器件与全车负载箱覆盖层 (零遮挡透明细框)
  var CAD_COMPONENTS = [
    // DC600V 主控器件
    { id: 'KM1', wireId: 'KM1_COIL', x: 346.0, y: 69.0, w: 19.0, h: 17.0, kind: 'relay', regions: ['overview', 'dc600'] },
    { id: 'KM2', wireId: 'KM2_NC', x: 348.0, y: 112.0, w: 17.0, h: 14.0, kind: 'relay', regions: ['overview', 'dc600'] },
    { id: 'FU5_FUSE', wireId: 'FU5_FUSE', x: 274.8, y: 63.0, w: 3.4, h: 6.5, kind: 'fuse', label: 'FU5', regions: ['overview', 'dc600', 'dc12'] },
    { id: 'FU6_FUSE', wireId: 'FU6_FUSE', x: 274.8, y: 103.2, w: 3.4, h: 6.5, kind: 'fuse', label: 'FU6', regions: ['overview', 'dc600', 'dc12'] },
    { id: 'VD0_DIODE', wireId: 'VD0_DIODE', x: 544.5, y: 144.2, w: 8, h: 8, kind: 'fuse', label: 'VD0', regions: ['overview', 'dc110_ctrl'] },
    { id: 'JYJC', wireId: '200', x: 396.6, y: 100.9, w: 26.1, h: 16.4, kind: 'jyjc', regions: ['overview', 'dc600', 'dc110_load', 'dc110_ctrl'] },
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
    { id: 'HL1', x: 729.0, y: 520.2, kind: 'lamp', regions: ['overview', 'dc110_ctrl'] },
    { id: 'HL2', x: 751.2, y: 520.2, kind: 'lamp', regions: ['overview', 'dc110_ctrl'] },
    { id: 'HL3', x: 771.8, y: 520.2, kind: 'lamp', regions: ['overview', 'dc110_ctrl'] },
    { id: 'HL4', x: 789.4, y: 520.2, kind: 'lamp', regions: ['overview', 'dc110_ctrl'] },
    { id: 'HL5', x: 806.0, y: 520.2, kind: 'lamp', regions: ['overview', 'dc110_ctrl'] },
    { id: 'HL6', x: 821.2, y: 520.2, kind: 'lamp', regions: ['overview', 'dc110_ctrl'] },

    // === AC220V 左侧 6 大负载箱 + 柜内 CZ/WG7/欠压板 (实时发光 + 可点击设故障) ===
    { id: 'INV1_BOX', label: '1~ 单相逆变器', x: 136.3, y: 401.6, w: 40.0, h: 25.0, kind: 'load_box', auxKey: 'inv1', wireId: '+140', regions: ['overview', 'ac_neutral'] },
    { id: 'WG7_GW', label: 'WG7 网关 (充电机)', x: 153.8, y: 346.3, w: 16.0, h: 13.4, kind: 'load_box', auxKey: 'cdqCtrl', wireId: '+130', regions: ['overview', 'dc600', 'ac_neutral'] },
    { id: 'UV_BOARD', label: '欠压保护板 (DC90~92V断开)', x: 153.8, y: 362.5, w: 16.0, h: 24.5, kind: 'load_box', auxKey: 'cdqCtrl', wireId: '+130', regions: ['overview', 'dc600', 'ac_neutral'] },
    { id: 'CZ_CABINET', label: 'CZ 柜内交流插座', x: 227.6, y: 433.8, w: 20.5, h: 12.0, kind: 'load_box', auxKey: 'czPower', wireId: 'U212', regions: ['overview', 'ac_neutral'] },
    { id: 'CZ_SOCKET', label: '交流插座 CZ', x: 166.4, y: 453.9, w: 15.5, h: 10.3, kind: 'load_box', auxKey: 'czPower', wireId: 'U212', regions: ['overview', 'ac_neutral'] },
    { id: 'PFJ_FAN', label: 'PFJ 排风机', x: 171.7, y: 482.0, r: 7.6, kind: 'load_box', auxKey: 'pfj', wireId: 'N7', regions: ['overview', 'ac_neutral'] },
    { id: 'BOILER_380', label: '电开水炉 (AC380V)', x: 170.3, y: 508.7, w: 15.9, h: 19.3, kind: 'load_box', auxKey: 'boiler', wireId: 'U34', warm: true, regions: ['overview', 'ac380'] },
    { id: 'HEAT1_BOX', label: '集便器伴热1', x: 160.7, y: 532.6, w: 19.9, h: 25.6, kind: 'load_box', auxKey: 'heat1', wireId: 'N31', warm: true, regions: ['overview', 'ac380'] },
    { id: 'HEAT2_BOX', label: '集便器伴热2', x: 160.7, y: 564.4, w: 19.9, h: 25.6, kind: 'load_box', auxKey: 'heat2', wireId: 'N32', warm: true, regions: ['overview', 'ac380'] },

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
    { id: 'LOAD_CSK', label: '厕所有无人显示', x: 322.9, y: 712.7, w: 22.3, h: 6.5, kind: 'load_box', auxKey: 'toiletDisp', wireId: '+136', warm: true, regions: ['overview', 'dc110_load'] },
    { id: 'LOAD_CSK1', label: 'CSK1', x: 323.1, y: 726.4, w: 10.5, h: 6.5, kind: 'load_box', auxKey: 'toiletDisp', wireId: '+136', warm: true, regions: ['overview', 'dc110_load'] },
    { id: 'LOAD_CSK2', label: 'CSK2', x: 334.6, y: 726.4, w: 11.3, h: 6.5, kind: 'load_box', auxKey: 'toiletDisp', wireId: '+136', warm: true, regions: ['overview', 'dc110_load'] },
    { id: 'LOAD_BOILER_CTRL', label: '开水炉控制', x: 353.2, y: 712.5, w: 9.8, h: 15.0, kind: 'load_box', auxKey: 'boilerCtrl', wireId: '+122', regions: ['overview', 'dc110_load'] },
    { id: 'LOAD_INV1_DC', label: '单相逆变器 (DC110V)', x: 369.6, y: 710.6, w: 8.8, h: 13.4, kind: 'load_box', auxKey: 'inv1', wireId: '+140', regions: ['overview', 'dc110_load'] },
    { id: 'LOAD_TCKZ', label: 'TCKZ / 集便控制', x: 383.4, y: 712.5, w: 12.5, h: 15.0, kind: 'load_box', auxKey: 'tckz', wireId: '+129', regions: ['overview', 'dc110_load'] },
    { id: 'LOAD_CCTV', label: '视频监控装置', x: 407.2, y: 713.4, w: 12.4, h: 15.1, kind: 'load_box', auxKey: 'cctv', wireId: '+189', regions: ['overview', 'dc110_load'] },
    { id: 'LOAD_WLAN', label: '无线局域网控制', x: 427.8, y: 709.4, w: 9.0, h: 13.5, kind: 'load_box', auxKey: 'wlan', wireId: '+160', regions: ['overview', 'dc110_load'] },
    { id: 'LOAD_ALARM_LIGHT', label: '声光指示照明', x: 446.5, y: 726.0, w: 12.5, h: 7.0, kind: 'load_box', auxKey: 'alarmLight', wireId: '+116', warm: true, regions: ['overview', 'dc110_load'] },
    { id: 'LOAD_AXLE_REC', label: '轴报记录仪 (广播电源箱)', x: 461.2, y: 715.4, w: 20.1, h: 17.8, kind: 'load_box', auxKey: 'axleRec', wireId: '+110C', regions: ['overview', 'dc110_load'] },
    { id: 'LOAD_ZWY', label: 'ZWY 轴温仪', x: 477.2, y: 663.1, w: 16.1, h: 6.8, kind: 'load_box', auxKey: 'zwy', wireId: '+116', regions: ['overview', 'dc110_load'] },
    { id: 'LOAD_LIGHT_BOX', label: '照明控制箱', x: 531.7, y: 700.9, w: 80.9, h: 39.1, kind: 'load_box', auxKey: 'lightCtrlBox', wireId: '+110C', regions: ['overview', 'dc110_load'] },
    { id: 'LOAD_WASH_LIGHT', label: '洗脸室灯', x: 618.9, y: 725.9, w: 14.0, h: 13.8, kind: 'load_box', auxKey: 'washLight', wireId: '+132', warm: true, regions: ['overview', 'dc110_load'] },
    { id: 'LOAD_EMERG_LIGHT', label: '应急灯', x: 646.5, y: 709.5, w: 6.0, h: 21.0, kind: 'load_box', auxKey: 'emergLight', onText: '照明/应急点亮', offText: '关闭/待机', wireId: '+131', warm: true, regions: ['overview', 'dc110_load'] },
    { id: 'LOAD_MAINT_LIGHT', label: '检修灯', x: 679.0, y: 668.6, r: 2.6, kind: 'load_box', auxKey: 'maintLight', wireId: '+143', warm: true, regions: ['overview', 'dc110_load'] },
    { id: 'LOAD_FHQ', label: 'FHQ 铁科院防滑器', x: 735.5, y: 658.1, w: 15.6, h: 11.0, kind: 'load_box', auxKey: 'fhq', wireId: '+115', regions: ['overview', 'dc110_load'] },
    { id: 'FHQ_PRESS_SW', label: '压力开关 (FK/FD)', x: 683.6, y: 743.2, w: 15.6, h: 5.1, kind: 'load_box', auxKey: 'fhq', wireId: '+115', regions: ['overview', 'dc110_load'] },
    { id: 'FHQ_VALVE1', label: '排风阀轴1', x: 707.9, y: 743.4, w: 10.2, h: 5.6, kind: 'load_box', auxKey: 'fhq', wireId: '+115', regions: ['overview', 'dc110_load'] },
    { id: 'FHQ_VALVE2', label: '排风阀轴2', x: 720.8, y: 743.4, w: 10.2, h: 5.6, kind: 'load_box', auxKey: 'fhq', wireId: '+115', regions: ['overview', 'dc110_load'] },
    { id: 'FHQ_VALVE3', label: '排风阀轴3', x: 733.7, y: 743.4, w: 10.2, h: 5.6, kind: 'load_box', auxKey: 'fhq', wireId: '+115', regions: ['overview', 'dc110_load'] },
    { id: 'FHQ_VALVE4', label: '排风阀轴4', x: 746.5, y: 743.4, w: 10.2, h: 5.6, kind: 'load_box', auxKey: 'fhq', wireId: '+115', regions: ['overview', 'dc110_load'] },
    { id: 'FHQ_SPD1', label: '速度传感器1', x: 761.2, y: 744.6, w: 13.8, h: 3.6, kind: 'load_box', auxKey: 'fhq', wireId: '+115', regions: ['overview', 'dc110_load'] },
    { id: 'FHQ_SPD2', label: '速度传感器2', x: 777.7, y: 744.6, w: 13.8, h: 3.6, kind: 'load_box', auxKey: 'fhq', wireId: '+115', regions: ['overview', 'dc110_load'] },
    { id: 'FHQ_SPD3', label: '速度传感器3', x: 794.1, y: 744.6, w: 13.9, h: 3.6, kind: 'load_box', auxKey: 'fhq', wireId: '+115', regions: ['overview', 'dc110_load'] },
    { id: 'FHQ_SPD4', label: '速度传感器4', x: 810.6, y: 744.6, w: 13.9, h: 3.6, kind: 'load_box', auxKey: 'fhq', wireId: '+115', regions: ['overview', 'dc110_load'] },
    { id: 'FHQ_BRAKE_HOST', label: '制动监测主机', x: 830.6, y: 741.6, w: 16.4, h: 5.7, kind: 'load_box', auxKey: 'fhq', wireId: '+115', regions: ['overview', 'dc110_load'] },
    { id: 'LOAD_TAIL_LIGHT', label: '尾灯/列尾插座 (DC48V / DY3)', x: 894.1, y: 708.2, w: 7.8, h: 9.3, kind: 'load_box', auxKey: 'dy3_48v', wireId: '+48V3', warm: true, regions: ['overview', 'dc110_load', 'dc48'] },
    { id: 'LOAD_SIDE_LIGHT', label: '侧灯插座 (DC48V / DY2)', x: 907.8, y: 707.5, w: 12.6, h: 10.2, kind: 'load_box', auxKey: 'dy2_48v', wireId: '+48V1', warm: true, regions: ['overview', 'dc110_load', 'dc48'] },
    { id: 'LOAD_PHONE_SOCKET', label: '电话插座 (DC48V / DY2)', x: 928.6, y: 707.9, w: 7.8, h: 15.1, kind: 'load_box', auxKey: 'dy2_48v', wireId: '+48V1', regions: ['overview', 'dc110_load', 'dc48'] },

    // ==================== 15 个霍尔电压/电流传感器与调理模块 (问题三: 全部绑定独立故障ID，支持本体/断线/虚接/±12V/短路) ====================
    { id: 'JK1', x: 275.1, y: 47.8, w: 9.7, h: 7.0, kind: 'sensor', sig: 'a1', wireId: 'JK1_FAULT', regions: ['overview', 'dc600', 'dc12'] },
    { id: 'JK2', x: 275.1, y: 88.2, w: 9.7, h: 6.9, kind: 'sensor', sig: 'a2', wireId: 'JK2_FAULT', regions: ['overview', 'dc600', 'dc12'] },
    { id: 'JK11', x: 313.6, y: 48.0, w: 9.6, h: 7.0, kind: 'sensor', sig: 'a18', wireId: 'JK11_FAULT', regions: ['overview', 'dc600', 'dc12'] },
    { id: 'JK12', x: 313.6, y: 88.4, w: 9.6, h: 7.0, kind: 'sensor', sig: 'a19', wireId: 'JK12_FAULT', regions: ['overview', 'dc600', 'dc12'] },
    { id: 'JK8', x: 403.7, y: 60.9, w: 12.4, h: 26.4, kind: 'sensor', sig: 'a12', wireId: 'JK8_FAULT', regions: ['overview', 'dc600', 'dc12'] },
    { id: 'JK3', x: 434.5, y: 139.1, w: 7.9, h: 21.1, kind: 'sensor', sig: 'a3', wireId: 'JK3_FAULT', regions: ['overview', 'dc600', 'dc12'] },
    { id: 'JK6', x: 528.0, y: 196.7, w: 7.0, h: 36.0, kind: 'sensor', sig: 'a6', wireId: 'JK6_FAULT', regions: ['overview', 'ac380', 'dc12'] },
    { id: 'JK7', x: 575.9, y: 336.9, w: 8.1, h: 36.0, kind: 'sensor', sig: 'a9', wireId: 'JK7_FAULT', regions: ['overview', 'ac380', 'dc12'] },
    { id: 'JK9', x: 276.0, y: 196.1, w: 9.7, h: 13.4, kind: 'sensor', sig: 'a13', wireId: 'JK9_FAULT', regions: ['overview', 'dc600', 'ac380', 'dc12'] },
    { id: 'JK10', x: 270.6, y: 229.0, w: 9.7, h: 13.3, kind: 'sensor', sig: 'a15', wireId: 'JK10_FAULT', regions: ['overview', 'dc600', 'ac380', 'dc12'] },
    { id: 'JK13', x: 150.9, y: 606.6, w: 10.6, h: 49.1, kind: 'sensor', sig: 'a4', wireId: 'JK13_FAULT', regions: ['overview', 'dc110_load', 'dc12'] },
    { id: 'TLMK', x: 144.8, y: 667.4, w: 22.2, h: 14.0, kind: 'sensor', sig: 'a4', wireId: 'TLMK_FAULT', regions: ['overview', 'dc110_load', 'dc12'] },
    { id: 'JK5', x: 181.7, y: 635.7, w: 9.5, h: 5.5, kind: 'sensor', sig: 'a5', wireId: 'JK5_FAULT', regions: ['overview', 'dc110_load', 'dc12'] },
    { id: 'JK14', x: 193.2, y: 658.5, w: 9.9, h: 5.5, kind: 'sensor', sig: 'a83', wireId: 'JK14_FAULT', regions: ['overview', 'dc110_load', 'dc12'] },
    { id: 'JK4', x: 223.7, y: 661.2, w: 9.5, h: 5.3, kind: 'sensor', sig: 'a82', wireId: 'JK4_FAULT', regions: ['overview', 'dc110_load', 'dc12'] },

    // ==================== 9 个右上角压力/过热保护开关与温度传感器 ST (7A-8A) ====================
    { id: 'FT14', label: 'FT14 预热1-2超温保护', x: 877, y: 60, w: 19, h: 16, kind: 'prot_sw', sig: 'ft14_ok', wireId: 'HVAC_FT14_OT', regions: ['overview', 'dc24'] },
    { id: 'FT13', label: 'FT13 预热1-1超温保护', x: 897, y: 60, w: 19, h: 16, kind: 'prot_sw', sig: 'ft13_ok', wireId: 'HVAC_FT13_OT', regions: ['overview', 'dc24'] },
    { id: 'FP12', label: 'FP12 压机1-2高低压开关', x: 919, y: 60, w: 19, h: 16, kind: 'prot_sw', sig: 'fp12_ok', wireId: 'HVAC_LP2_LEAK', regions: ['overview', 'dc24'] },
    { id: 'FP11', label: 'FP11 压机1-1高低压开关', x: 941, y: 60, w: 19, h: 16, kind: 'prot_sw', sig: 'fp11_ok', wireId: 'HVAC_HP1_DIRTY', regions: ['overview', 'dc24'] },
    { id: 'ST', label: 'ST 车内温度传感器 PT100', x: 968, y: 70, w: 24, h: 22, kind: 'prot_sw', sig: 'pt100Ok', wireId: 'PT100_WA', regions: ['overview', 'dc24'] },
    { id: 'FT24', label: 'FT24 预热2-2超温保护', x: 1033, y: 66, w: 19, h: 17, kind: 'prot_sw', sig: 'ft24_ok', wireId: 'HVAC_FT24_OT', regions: ['overview', 'dc24'] },
    { id: 'FT23', label: 'FT23 预热2-1超温保护', x: 1054, y: 66, w: 19, h: 17, kind: 'prot_sw', sig: 'ft23_ok', wireId: 'HVAC_FT23_OT', regions: ['overview', 'dc24'] },
    { id: 'FP22', label: 'FP22 压机2-2高低压开关', x: 1075, y: 66, w: 19, h: 17, kind: 'prot_sw', sig: 'fp22_ok', wireId: 'HVAC_LP4_LEAK', regions: ['overview', 'dc24'] },
    { id: 'FP21', label: 'FP21 压机2-1高低压开关', x: 1097, y: 66, w: 19, h: 17, kind: 'prot_sw', sig: 'fp21_ok', wireId: 'HVAC_HP3_DIRTY', regions: ['overview', 'dc24'] },
    // PLC1 左侧与右下热继电器故障触点 (可点击直接注入故障)
    { id: 'FR24_IN', label: '531 FR24 2号冷凝风机热继故障触点', x: 939.2, y: 209.0, w: 6.2, h: 4.8, kind: 'prot_sw', sig: 'fr24_ok', wireId: 'FR24_NC', regions: ['overview', 'dc24'] },
    { id: 'FR14_IN', label: '530 FR14 1号冷凝风机热继故障触点', x: 939.2, y: 214.9, w: 6.2, h: 4.8, kind: 'prot_sw', sig: 'fr14_ok', wireId: 'FR14_NC', regions: ['overview', 'dc24'] },
    { id: 'FR22_FB', label: '511 FR22 2号强风热继故障触点', x: 1019.0, y: 449.3, w: 7.2, h: 5.0, kind: 'prot_sw', sig: 'fr22_ok', wireId: 'FR22_NC', regions: ['overview', 'dc24'] },
    { id: 'FR12_FB', label: '510 FR12 1号强风热继故障触点', x: 1019.0, y: 456.3, w: 7.2, h: 5.0, kind: 'prot_sw', sig: 'fr12_ok', wireId: 'FR12_NC', regions: ['overview', 'dc24'] },
    { id: 'FR21_FB', label: '509 FR21 2号弱风热继故障触点', x: 1019.0, y: 463.6, w: 7.2, h: 5.0, kind: 'prot_sw', sig: 'fr21_ok', wireId: 'FR21_NC', regions: ['overview', 'dc24'] },
    { id: 'FR11_FB', label: '508 FR11 1号弱风热继故障触点', x: 1019.0, y: 470.5, w: 7.2, h: 5.0, kind: 'prot_sw', sig: 'fr11_ok', wireId: 'FR11_NC', regions: ['overview', 'dc24'] },
    // PLC1 右侧梯形图压力/超温保护开关块
    { id: 'LAD_FP2', label: 'FP21/FP22 机组2高低压开关', x: 1033.6, y: 337.3, w: 8.0, h: 13.8, kind: 'prot_sw', sig: 'fp21_ok', wireId: 'HVAC_HP3_DIRTY', regions: ['overview', 'dc24'] },
    { id: 'LAD_FT2', label: 'FT23/FT24 机组2超温开关', x: 1033.7, y: 359.2, w: 7.9, h: 13.4, kind: 'prot_sw', sig: 'ft23_ok', wireId: 'HVAC_FT23_OT', regions: ['overview', 'dc24'] },
    { id: 'LAD_FP1', label: 'FP11/FP12 机组1高低压开关', x: 1033.6, y: 409.9, w: 8.8, h: 13.8, kind: 'prot_sw', sig: 'fp11_ok', wireId: 'HVAC_HP1_DIRTY', regions: ['overview', 'dc24'] },
    { id: 'LAD_FT1', label: 'FT13/FT14 机组1超温开关', x: 1033.8, y: 425.0, w: 8.6, h: 13.2, kind: 'prot_sw', sig: 'ft13_ok', wireId: 'HVAC_FT13_OT', regions: ['overview', 'dc24'] },

    // ==================== 2 个图上可直接点击按钮 SB1 / SB3 ====================
    { id: 'SB1', label: 'SB1 绝缘自检按钮', x: 378, y: 56, w: 12, h: 11, kind: 'pushbtn', sig: 'insulTest', action: 'sb1:toggle', regions: ['overview', 'dc600'] },
    { id: 'SB3', label: 'SB3 紧急断电按钮', x: 632, y: 205, w: 22, h: 16, kind: 'pushbtn', sig: 'sb3Tripped', action: 'sb3:toggle', danger: true, regions: ['overview', 'dc110_ctrl', 'dc24'] },

    // ==================== 25 个实时励磁继电器/接触器线圈 ====================
    { id: 'COIL_KA10', label: 'KA10 I路驱动继电器', x: 586.4, y: 94.8, w: 3.9, h: 6.1, kind: 'coil', sig: 'ka10On', wireId: 'KA10_COIL', regions: ['overview', 'dc110_ctrl'] },
    { id: 'COIL_KA20', label: 'KA20 II路驱动继电器', x: 586.4, y: 118.0, w: 3.9, h: 6.2, kind: 'coil', sig: 'ka20On', wireId: 'KA20_COIL', regions: ['overview', 'dc110_ctrl'] },
    { id: 'COIL_KM3', label: 'KM3 供电允许接触器', x: 586.8, y: 145.4, w: 3.5, h: 5.6, kind: 'coil', sig: 'km3On', wireId: '198A', regions: ['overview', 'dc110_ctrl'] },
    { id: 'COIL_KM1', label: 'KM1 线圈 (I路主接触器)', x: 699.3, y: 229.7, w: 4.0, h: 6.1, kind: 'coil', sig: 'km1On', wireId: '+151', regions: ['overview', 'dc110_ctrl', 'dc24'] },
    { id: 'COIL_KM2', label: 'KM2 线圈 (II路主接触器)', x: 699.3, y: 246.5, w: 4.0, h: 6.1, kind: 'coil', sig: 'km2On', wireId: '+152', regions: ['overview', 'dc110_ctrl', 'dc24'] },
    { id: 'COIL_KA3', label: 'KA3 试验暖继电器', x: 760.0, y: 93.4, w: 9.4, h: 5.1, kind: 'coil', sig: 'ka3On', warm: true, wireId: 'KA3_COIL', regions: ['overview', 'dc110_ctrl', 'dc24'] },
    { id: 'COIL_KA4', label: 'KA4 试验冷继电器', x: 760.0, y: 100.0, w: 9.4, h: 5.1, kind: 'coil', sig: 'ka4On', wireId: 'KA4_COIL', regions: ['overview', 'dc110_ctrl', 'dc24'] },
    { id: 'COIL_KM8', label: 'KM8 客室电热I接触器', x: 1094.8, y: 289.5, w: 2.8, h: 4.5, kind: 'coil', sig: 'km8', warm: true, wireId: 'DR15_OPEN', regions: ['overview', 'dc24'] },
    { id: 'COIL_KM9', label: 'KM9 客室电热II接触器', x: 1094.8, y: 296.6, w: 2.8, h: 4.6, kind: 'coil', sig: 'km9', warm: true, wireId: 'DR16_OPEN', regions: ['overview', 'dc24'] },
    { id: 'COIL_KA9', label: 'KA9 电热II辅助', x: 1095.3, y: 309.5, w: 2.8, h: 4.2, kind: 'coil', sig: 'km9', warm: true, wireId: 'KA9_AUX', regions: ['overview', 'dc24'] },
    { id: 'COIL_KM24', label: 'KM24 冷凝风机24', x: 1096.3, y: 318.2, w: 2.8, h: 4.2, kind: 'coil', sig: 'km24', wireId: 'KM24_COIL', regions: ['overview', 'dc24'] },
    { id: 'COIL_KM22', label: 'KM22 强风2', x: 1096.3, y: 325.6, w: 2.8, h: 4.3, kind: 'coil', sig: 'km22', wireId: 'KM22_COIL', regions: ['overview', 'dc24'] },
    { id: 'COIL_KM21', label: 'KM21 弱风2', x: 1096.3, y: 333.3, w: 2.8, h: 4.3, kind: 'coil', sig: 'km21', wireId: 'KM21_COIL', regions: ['overview', 'dc24'] },
    { id: 'COIL_KM27', label: 'KM27 制冷2-2', x: 1096.3, y: 340.6, w: 2.8, h: 4.3, kind: 'coil', sig: 'km27', wireId: 'U27', regions: ['overview', 'dc24'] },
    { id: 'COIL_KM26', label: 'KM26 制冷2-1', x: 1096.3, y: 347.6, w: 2.8, h: 4.3, kind: 'coil', sig: 'km26', wireId: 'U26', regions: ['overview', 'dc24'] },
    { id: 'COIL_KM29', label: 'KM29 制暖2-2', x: 1096.3, y: 361.7, w: 2.8, h: 4.3, kind: 'coil', sig: 'km29', warm: true, wireId: 'U29', regions: ['overview', 'dc24'] },
    { id: 'COIL_KM28', label: 'KM28 制暖2-1', x: 1096.3, y: 369.3, w: 2.8, h: 4.2, kind: 'coil', sig: 'km28', warm: true, wireId: 'U28', regions: ['overview', 'dc24'] },
    { id: 'COIL_KA8', label: 'KA8 电热I辅助', x: 1093.1, y: 376.5, w: 2.5, h: 4.2, kind: 'coil', sig: 'km8', warm: true, wireId: 'KA8_AUX', regions: ['overview', 'dc24'] },
    // KA11~KA24 故障锁存继电器线圈
    { id: 'COIL_KA22', label: 'KA22 制冷2-2故障锁存', x: 1050.1, y: 312.8, w: 2.8, h: 4.2, kind: 'coil', sig: 'ka22Fault', wireId: 'HVAC_LP4_LEAK', regions: ['overview', 'dc24'] },
    { id: 'COIL_KA21', label: 'KA21 制冷2-1故障锁存', x: 1064.0, y: 351.6, w: 2.8, h: 4.2, kind: 'coil', sig: 'ka21Fault', wireId: 'HVAC_LP3_LEAK', regions: ['overview', 'dc24'] },
    { id: 'COIL_KA24', label: 'KA24 制暖2-2故障锁存', x: 1047.1, y: 355.9, w: 2.8, h: 4.2, kind: 'coil', sig: 'ka24Fault', wireId: 'HVAC_FT24_OT', regions: ['overview', 'dc24'] },
    { id: 'COIL_KA23', label: 'KA23 制暖2-1故障锁存', x: 1059.8, y: 373.1, w: 2.8, h: 4.2, kind: 'coil', sig: 'ka23Fault', wireId: 'HVAC_FT23_OT', regions: ['overview', 'dc24'] },
    { id: 'COIL_KA12', label: 'KA12 制冷1-2故障锁存', x: 1056.4, y: 395.9, w: 2.7, h: 4.3, kind: 'coil', sig: 'ka12Fault', wireId: 'HVAC_LP2_LEAK', regions: ['overview', 'dc24'] },
    { id: 'COIL_KA11', label: 'KA11 制冷1-1故障锁存', x: 1040.5, y: 399.8, w: 2.8, h: 4.3, kind: 'coil', sig: 'ka11Fault', wireId: 'HVAC_LP1_LEAK', regions: ['overview', 'dc24'] },
    { id: 'COIL_KA14', label: 'KA14 制暖1-2故障锁存', x: 1058.5, y: 439.4, w: 2.7, h: 4.2, kind: 'coil', sig: 'ka14Fault', wireId: 'HVAC_FT14_OT', regions: ['overview', 'dc24'] },
    { id: 'COIL_KA13', label: 'KA13 制暖1-1故障锁存', x: 1040.0, y: 443.2, w: 2.8, h: 4.3, kind: 'coil', sig: 'ka13Fault', wireId: 'HVAC_FT13_OT', regions: ['overview', 'dc24'] },
    { id: 'COIL_KM14', label: 'KM14 冷凝风机14', x: 1096.3, y: 383.9, w: 2.8, h: 4.3, kind: 'coil', sig: 'km14', wireId: 'KM14_COIL', regions: ['overview', 'dc24'] },
    { id: 'COIL_KM12', label: 'KM12 强风1', x: 1096.3, y: 391.5, w: 2.8, h: 4.2, kind: 'coil', sig: 'km12', wireId: 'KM12_COIL', regions: ['overview', 'dc24'] },
    { id: 'COIL_KM11', label: 'KM11 弱风1', x: 1096.3, y: 406.3, w: 2.8, h: 4.3, kind: 'coil', sig: 'km11', wireId: 'KM11_COIL', regions: ['overview', 'dc24'] },
    { id: 'COIL_KM17', label: 'KM17 制冷1-2', x: 1096.3, y: 413.2, w: 2.8, h: 4.3, kind: 'coil', sig: 'km17', wireId: 'U17', regions: ['overview', 'dc24'] },
    { id: 'COIL_KM16', label: 'KM16 制冷1-1', x: 1096.3, y: 420.4, w: 2.8, h: 4.2, kind: 'coil', sig: 'km16', wireId: 'U16', regions: ['overview', 'dc24'] },
    { id: 'COIL_KM19', label: 'KM19 制暖1-2', x: 1096.3, y: 427.8, w: 2.8, h: 4.3, kind: 'coil', sig: 'km19', warm: true, wireId: 'U19', regions: ['overview', 'dc24'] },
    { id: 'COIL_KM18', label: 'KM18 制暖1-1', x: 1096.3, y: 435.0, w: 2.8, h: 4.2, kind: 'coil', sig: 'km18', warm: true, wireId: 'U18', regions: ['overview', 'dc24'] },
    { id: 'COIL_KM5', label: 'KM5 半夜灯接触器', x: 599.5, y: 650.8, w: 3.5, h: 4.8, kind: 'coil', sig: 'km5Coil', warm: true, wireId: 'KM5_MAIN', regions: ['overview', 'dc110_load'] },
    { id: 'COIL_KM6', label: 'KM6 终夜灯接触器', x: 604.5, y: 650.8, w: 3.5, h: 4.8, kind: 'coil', sig: 'km6Coil', warm: true, wireId: 'KM6_MAIN', regions: ['overview', 'dc110_load'] },
    { id: 'COIL_KM7', label: 'KM7 应急灯主电继电器', x: 609.5, y: 650.8, w: 3.5, h: 4.8, kind: 'coil', sig: 'km7Coil', warm: true, wireId: 'KM7_MAIN', regions: ['overview', 'dc110_load'] },
    { id: 'COIL_KM3_E', label: 'KM3 供电允许 (Row E)', x: 971.6, y: 634.1, w: 7.5, h: 4.9, kind: 'coil', sig: 'km3AllowOk', warm: true, wireId: '198A', regions: ['overview', 'dc110_load'] },
    { id: 'COIL_KA15', label: 'KA15 逆变器1正常信号', x: 221.6, y: 193.4, w: 2.8, h: 4.3, kind: 'coil', sig: 'ka15On', wireId: 'KA15_AUX', regions: ['overview', 'dc600', 'ac380'] },
    { id: 'COIL_KA25', label: 'KA25 逆变器1故障信号', x: 221.6, y: 199.0, w: 2.8, h: 4.3, kind: 'coil', sig: 'ka25On', wireId: 'KA25_AUX', regions: ['overview', 'dc600', 'ac380'] },
    { id: 'COIL_KA18', label: 'KA18 逆变器减载信号', x: 221.6, y: 205.8, w: 2.8, h: 4.3, kind: 'coil', sig: 'ka18On', wireId: 'KA18_AUX', regions: ['overview', 'dc600', 'ac380'] },
    { id: 'COIL_KA16', label: 'KA16 逆变器2正常信号', x: 222.0, y: 270.7, w: 2.8, h: 4.4, kind: 'coil', sig: 'ka16On', wireId: 'KA16_AUX', regions: ['overview', 'dc600', 'ac380'] },
    { id: 'COIL_KA26', label: 'KA26 逆变器2故障信号', x: 222.0, y: 275.8, w: 2.8, h: 4.3, kind: 'coil', sig: 'ka26On', wireId: 'KA26_AUX', regions: ['overview', 'dc600', 'ac380'] },
    { id: 'COIL_KA17', label: 'KA17 充电机正常信号', x: 235.2, y: 367.1, w: 2.8, h: 4.3, kind: 'coil', sig: 'ka17On', wireId: 'KA17_AUX', regions: ['overview', 'dc600', 'ac_neutral'] },
    { id: 'COIL_KA27', label: 'KA27 充电机故障信号', x: 235.2, y: 373.3, w: 2.8, h: 4.3, kind: 'coil', sig: 'ka27On', wireId: 'KA27_AUX', regions: ['overview', 'dc600', 'ac_neutral'] },
    { id: 'COIL_KM4', label: 'KM4 电池欠压保护', x: 235.2, y: 380.0, w: 2.8, h: 4.3, kind: 'coil', sig: 'km4On', wireId: 'KM4_MAIN', regions: ['overview', 'dc600', 'ac_neutral'] },

    // ==================== 6 个 HMI 触摸屏 / 网关 / 适配器 ====================
    { id: 'SPT', label: 'SPT 触摸屏1', x: 1079.1, y: 460.3, w: 54.9, h: 24.9, kind: 'hmi', regions: ['overview', 'dc24'] },
    { id: 'XTOPMQ', label: 'XTOPMQ 触摸屏2', x: 1067.3, y: 509.8, w: 63.9, h: 29.2, kind: 'hmi', regions: ['overview', 'dc24'] },
    { id: 'WG1', label: 'WG1 网关', x: 920.0, y: 561.1, w: 14.8, h: 12.8, kind: 'hmi', regions: ['overview', 'dc24'] },
    { id: 'SPQ1', label: '适配器 SPQ (PLC1)', x: 970.2, y: 560.9, w: 23.8, h: 13.1, kind: 'hmi', regions: ['overview', 'dc24'] },
    { id: 'WG9', label: 'WG9 网关', x: 346.9, y: 522.3, w: 17.8, h: 15.5, kind: 'hmi', regions: ['overview', 'dc24'] },
    { id: 'SPQ2', label: '适配器 SPQ (PLC2)', x: 408.8, y: 521.9, w: 28.8, h: 15.9, kind: 'hmi', regions: ['overview', 'dc24'] },

    // ==================== 全部接触器主触头热区 (问题二、七: 断路/虚接/粘连) ====================
    { id: 'CT_KM1_M', label: 'KM1主触头', x: 352.0, y: 71.0, w: 6.8, h: 13.0, kind: 'contact', wireId: 'KM1_MAIN', regions: ['overview', 'dc600'] },
    { id: 'CT_KM2_M', label: 'KM2主触头', x: 352.0, y: 110.0, w: 6.8, h: 13.0, kind: 'contact', wireId: 'KM2_MAIN', regions: ['overview', 'dc600'] },
    { id: 'CT_KM4_M', label: 'KM4主触头', x: 235.2, y: 615.8, w: 5.4, h: 6.0, kind: 'contact', wireId: 'KM4_MAIN', regions: ['overview', 'dc110_load'] },
    { id: 'CT_KM3_M', label: 'KM3主触头', x: 236.0, y: 641.3, w: 5.4, h: 6.0, kind: 'contact', wireId: 'KM3_MAIN', regions: ['overview', 'dc110_load'] },
    { id: 'CT_KM5_M', label: 'KM5主触头(半夜灯)', x: 291.2, y: 665.2, w: 5.6, h: 5.6, kind: 'contact', wireId: 'KM5_MAIN', regions: ['overview', 'dc110_load'] },
    { id: 'CT_KM6_M', label: 'KM6主触头(终夜灯)', x: 309.2, y: 665.2, w: 5.6, h: 5.6, kind: 'contact', wireId: 'KM6_MAIN', regions: ['overview', 'dc110_load'] },
    { id: 'CT_KM7_M', label: 'KM7主触头(应急灯)', x: 645.1, y: 667.4, w: 5.6, h: 5.6, kind: 'contact', wireId: 'KM7_MAIN', regions: ['overview', 'dc110_load'] },
    { id: 'CT_KM8_M', label: 'KM8主触头(电热I)', x: 339.0, y: 259.2, w: 16.5, h: 5.4, kind: 'contact', wireId: 'KM8_MAIN', regions: ['overview', 'dc600'] },
    { id: 'CT_KM9_M', label: 'KM9主触头(电热II)', x: 388.0, y: 259.2, w: 16.5, h: 5.4, kind: 'contact', wireId: 'KM9_MAIN', regions: ['overview', 'dc600'] },
    { id: 'CT_KM19_M', label: 'KM19主触头(预热1-2)', x: 437.5, y: 264.5, w: 12.0, h: 4.6, kind: 'contact', wireId: 'KM19_MAIN', regions: ['overview', 'ac380'] },
    { id: 'CT_KM18_M', label: 'KM18主触头(预热1-1)', x: 458.8, y: 264.5, w: 12.0, h: 4.6, kind: 'contact', wireId: 'KM18_MAIN', regions: ['overview', 'ac380'] },
    { id: 'CT_KM17_M', label: 'KM17主触头(压机1-2)', x: 482.5, y: 242.4, w: 14.0, h: 5.2, kind: 'contact', wireId: 'KM17_MAIN', regions: ['overview', 'ac380'] },
    { id: 'CT_KM16_M', label: 'KM16主触头(压机1-1)', x: 509.6, y: 242.4, w: 14.0, h: 5.2, kind: 'contact', wireId: 'KM16_MAIN_U', regions: ['overview', 'ac380'] },
    { id: 'CT_KM14_M', label: 'KM14主触头(冷凝14)', x: 549.8, y: 235.2, w: 14.0, h: 5.2, kind: 'contact', wireId: 'KM14_MAIN', regions: ['overview', 'ac380'] },
    { id: 'CT_KM12_M', label: 'KM12主触头(强风1)', x: 577.6, y: 235.2, w: 14.0, h: 5.2, kind: 'contact', wireId: 'KM12_MAIN', regions: ['overview', 'ac380'] },
    { id: 'CT_KM11_M', label: 'KM11主触头(弱风1)', x: 597.0, y: 235.2, w: 14.0, h: 5.2, kind: 'contact', wireId: 'KM11_MAIN', regions: ['overview', 'ac380'] },
    { id: 'CT_KM29_M', label: 'KM29主触头(预热2-2)', x: 486.8, y: 404.5, w: 12.0, h: 4.6, kind: 'contact', wireId: 'KM29_MAIN', regions: ['overview', 'ac380'] },
    { id: 'CT_KM28_M', label: 'KM28主触头(预热2-1)', x: 508.0, y: 404.5, w: 12.0, h: 4.6, kind: 'contact', wireId: 'KM28_MAIN', regions: ['overview', 'ac380'] },
    { id: 'CT_KM27_M', label: 'KM27主触头(压机2-2)', x: 531.8, y: 382.6, w: 14.0, h: 5.2, kind: 'contact', wireId: 'KM27_MAIN', regions: ['overview', 'ac380'] },
    { id: 'CT_KM26_M', label: 'KM26主触头(压机2-1)', x: 558.8, y: 382.6, w: 14.0, h: 5.2, kind: 'contact', wireId: 'KM26_MAIN_U', regions: ['overview', 'ac380'] },
    { id: 'CT_KM24_M', label: 'KM24主触头(冷凝24)', x: 599.5, y: 375.4, w: 14.0, h: 5.2, kind: 'contact', wireId: 'KM24_MAIN', regions: ['overview', 'ac380'] },
    { id: 'CT_KM22_M', label: 'KM22主触头(强风2)', x: 627.0, y: 375.4, w: 14.0, h: 5.2, kind: 'contact', wireId: 'KM22_MAIN', regions: ['overview', 'ac380'] },
    { id: 'CT_KM21_M', label: 'KM21主触头(弱风2)', x: 646.6, y: 375.4, w: 14.0, h: 5.2, kind: 'contact', wireId: 'KM21_MAIN', regions: ['overview', 'ac380'] },

    // ==================== 供电/驱动辅助触头 ====================
    { id: 'CT_KM2_NC', label: 'KM2常闭互锁', x: 559.5, y: 94.8, w: 9.0, h: 6.0, kind: 'contact', wireId: 'KM2_NC', regions: ['overview', 'dc110_ctrl'] },
    { id: 'CT_KM1_NC', label: 'KM1常闭互锁', x: 559.5, y: 118.2, w: 9.0, h: 6.0, kind: 'contact', wireId: 'KM1_NC', regions: ['overview', 'dc110_ctrl'] },
    { id: 'CT_KA10_A', label: 'KA10常开辅助', x: 665.2, y: 229.8, w: 7.4, h: 6.0, kind: 'contact', wireId: 'KA10_AUX', regions: ['overview', 'dc110_ctrl', 'dc24'] },
    { id: 'CT_KA20_A', label: 'KA20常开辅助', x: 665.2, y: 246.8, w: 7.4, h: 6.0, kind: 'contact', wireId: 'KA20_AUX', regions: ['overview', 'dc110_ctrl', 'dc24'] },

    // ==================== KA4 / KA3 16 路硬接线辅助触头 (问题十: 甩线/虚接/短路粘连) ====================
    { id: 'CT_KA4_555', label: 'KA4-555 强风1', x: 794.4, y: 72.6, w: 6.8, h: 5.4, kind: 'contact', wireId: 'KA4_555', regions: ['overview', 'dc110_ctrl', 'dc24'] },
    { id: 'CT_KA4_565', label: 'KA4-565 强风2', x: 794.4, y: 79.2, w: 6.8, h: 5.4, kind: 'contact', wireId: 'KA4_565', regions: ['overview', 'dc110_ctrl', 'dc24'] },
    { id: 'CT_KA4_556', label: 'KA4-556 冷凝1', x: 794.4, y: 85.2, w: 6.8, h: 5.4, kind: 'contact', wireId: 'KA4_556', regions: ['overview', 'dc110_ctrl', 'dc24'] },
    { id: 'CT_KA4_566', label: 'KA4-566 冷凝2', x: 794.4, y: 91.3, w: 6.8, h: 5.4, kind: 'contact', wireId: 'KA4_566', regions: ['overview', 'dc110_ctrl', 'dc24'] },
    { id: 'CT_KA4_187', label: 'KA4-187 制冷1-1', x: 794.4, y: 97.9, w: 6.8, h: 5.4, kind: 'contact', wireId: 'KA4_187', regions: ['overview', 'dc110_ctrl', 'dc24'] },
    { id: 'CT_KA4_387', label: 'KA4-387 制冷2-1', x: 794.4, y: 103.8, w: 6.8, h: 5.4, kind: 'contact', wireId: 'KA4_387', regions: ['overview', 'dc110_ctrl', 'dc24'] },
    { id: 'CT_KA4_287', label: 'KA4-287 制冷1-2', x: 794.4, y: 111.5, w: 6.8, h: 5.4, kind: 'contact', wireId: 'KA4_287', regions: ['overview', 'dc110_ctrl', 'dc24'] },
    { id: 'CT_KA4_487', label: 'KA4-487 制冷2-2', x: 794.4, y: 118.0, w: 6.8, h: 5.4, kind: 'contact', wireId: 'KA4_487', regions: ['overview', 'dc110_ctrl', 'dc24'] },
    { id: 'CT_KA3_554', label: 'KA3-554 弱风1', x: 794.4, y: 142.9, w: 6.8, h: 5.4, kind: 'contact', wireId: 'KA3_554', regions: ['overview', 'dc110_ctrl', 'dc24'] },
    { id: 'CT_KA3_564', label: 'KA3-564 弱风2', x: 794.4, y: 149.0, w: 6.8, h: 5.4, kind: 'contact', wireId: 'KA3_564', regions: ['overview', 'dc110_ctrl', 'dc24'] },
    { id: 'CT_KA3_63',  label: 'KA3-63 制暖1-1', x: 794.4, y: 157.6, w: 6.8, h: 5.4, kind: 'contact', wireId: 'KA3_63', regions: ['overview', 'dc110_ctrl', 'dc24'] },
    { id: 'CT_KA3_67',  label: 'KA3-67 制暖2-1', x: 794.4, y: 164.1, w: 6.8, h: 5.4, kind: 'contact', wireId: 'KA3_67', regions: ['overview', 'dc110_ctrl', 'dc24'] },
    { id: 'CT_KA3_557', label: 'KA3-557 电热I', x: 794.4, y: 170.7, w: 6.8, h: 5.4, kind: 'contact', wireId: 'KA3_557', regions: ['overview', 'dc110_ctrl', 'dc24'] },
    { id: 'CT_KA3_43',  label: 'KA3-43 制暖1-2', x: 794.4, y: 178.2, w: 6.8, h: 5.4, kind: 'contact', wireId: 'KA3_43', regions: ['overview', 'dc110_ctrl', 'dc24'] },
    { id: 'CT_KA3_45',  label: 'KA3-45 制暖2-2', x: 794.4, y: 186.0, w: 6.8, h: 5.4, kind: 'contact', wireId: 'KA3_45', regions: ['overview', 'dc110_ctrl', 'dc24'] },
    { id: 'CT_KA3_567', label: 'KA3-567 电热II', x: 794.4, y: 192.8, w: 6.8, h: 5.4, kind: 'contact', wireId: 'KA3_567', regions: ['overview', 'dc110_ctrl', 'dc24'] },

    // ==================== PLC1 左侧输入 KA / KM 辅助触点 ====================
    { id: 'CT_KA18_IN', label: 'KA18(576)', x: 939.5, y: 155.0, w: 5.8, h: 5.0, kind: 'contact', wireId: 'KA18_AUX', regions: ['overview', 'dc24'] },
    { id: 'CT_KA27_IN', label: 'KA27(575)', x: 939.5, y: 161.3, w: 5.8, h: 5.0, kind: 'contact', wireId: 'KA27_AUX', regions: ['overview', 'dc24'] },
    { id: 'CT_KA26_IN', label: 'KA26(574)', x: 940.0, y: 166.9, w: 6.0, h: 5.0, kind: 'contact', wireId: 'KA26_AUX', regions: ['overview', 'dc24'] },
    { id: 'CT_KA25_IN', label: 'KA25(573)', x: 940.0, y: 172.9, w: 6.0, h: 5.0, kind: 'contact', wireId: 'KA25_AUX', regions: ['overview', 'dc24'] },
    { id: 'CT_KA17_IN', label: 'KA17(572)', x: 940.0, y: 179.0, w: 6.0, h: 5.0, kind: 'contact', wireId: 'KA17_AUX', regions: ['overview', 'dc24'] },
    { id: 'CT_KA16_IN', label: 'KA16(571)', x: 940.0, y: 185.1, w: 6.0, h: 5.0, kind: 'contact', wireId: 'KA16_AUX', regions: ['overview', 'dc24'] },
    { id: 'CT_KA15_IN', label: 'KA15(570)', x: 940.0, y: 191.1, w: 6.0, h: 5.0, kind: 'contact', wireId: 'KA15_AUX', regions: ['overview', 'dc24'] },
    { id: 'CT_KA22_IN', label: 'KA22(529)', x: 939.5, y: 221.3, w: 5.8, h: 5.0, kind: 'contact', wireId: 'KA22_AUX', regions: ['overview', 'dc24'] },
    { id: 'CT_KA21_IN', label: 'KA21(528)', x: 939.5, y: 227.4, w: 5.8, h: 5.0, kind: 'contact', wireId: 'KA21_AUX', regions: ['overview', 'dc24'] },
    { id: 'CT_KA12_IN', label: 'KA12(527)', x: 939.5, y: 233.6, w: 5.8, h: 5.0, kind: 'contact', wireId: 'KA12_AUX', regions: ['overview', 'dc24'] },
    { id: 'CT_KA11_IN', label: 'KA11(526)', x: 939.5, y: 239.7, w: 5.8, h: 5.0, kind: 'contact', wireId: 'KA11_AUX', regions: ['overview', 'dc24'] },
    { id: 'CT_KM2_FB',  label: 'KM2(522)',  x: 939.5, y: 264.1, w: 6.0, h: 5.0, kind: 'contact', wireId: 'KM2_AUX_FB', regions: ['overview', 'dc24'] },
    { id: 'CT_KM1_FB',  label: 'KM1(521)',  x: 939.5, y: 270.0, w: 6.0, h: 5.0, kind: 'contact', wireId: 'KM1_AUX_FB', regions: ['overview', 'dc24'] },

    // ==================== PLC1 右侧梯形图 KM / FR / FA / KA 辅助常开·常闭触点 (问题七) ====================
    { id: 'CT_KA8_M8',   label: 'KA8→KM8', x: 1080.0, y: 289.2, w: 5.8, h: 5.0, kind: 'contact', wireId: 'KA8_AUX', regions: ['overview', 'dc24'] },
    { id: 'CT_KA9_M9',   label: 'KA9→KM9', x: 1080.0, y: 296.3, w: 5.8, h: 5.0, kind: 'contact', wireId: 'KA9_AUX', regions: ['overview', 'dc24'] },
    { id: 'CT_KM22_NC9', label: 'KM22常闭(567)', x: 1037.6, y: 309.4, w: 5.6, h: 5.0, kind: 'contact', wireId: 'KM22_NC', regions: ['overview', 'dc24'] },
    { id: 'CT_KM22_NO4', label: 'KM22常开(566)', x: 1029.0, y: 317.8, w: 5.2, h: 5.0, kind: 'contact', wireId: 'KM22_NO', regions: ['overview', 'dc24'] },
    { id: 'CT_FR24_LD',  label: 'FR24常闭(566)', x: 1063.2, y: 317.8, w: 5.6, h: 5.0, kind: 'contact', wireId: 'FR24_NC', regions: ['overview', 'dc24'] },
    { id: 'CT_KM21_NC2', label: 'KM21常闭(565)', x: 1029.0, y: 325.3, w: 5.6, h: 5.0, kind: 'contact', wireId: 'KM21_NC', regions: ['overview', 'dc24'] },
    { id: 'CT_FR22_LD',  label: 'FR22常闭(565)', x: 1063.2, y: 325.3, w: 5.6, h: 5.0, kind: 'contact', wireId: 'FR22_NC', regions: ['overview', 'dc24'] },
    { id: 'CT_KM22_NC1', label: 'KM22常闭(564)', x: 1029.0, y: 333.0, w: 5.6, h: 5.0, kind: 'contact', wireId: 'KM22_NC', regions: ['overview', 'dc24'] },
    { id: 'CT_FR21_LD',  label: 'FR21常闭(564)', x: 1063.2, y: 333.0, w: 5.6, h: 5.0, kind: 'contact', wireId: 'FR21_NC', regions: ['overview', 'dc24'] },
    { id: 'CT_FA27_LD',  label: 'FA27常闭(487)', x: 1053.0, y: 340.2, w: 5.2, h: 5.0, kind: 'contact', wireId: 'FA27_NC', regions: ['overview', 'dc24'] },
    { id: 'CT_KA22_LD',  label: 'KA22常闭(487)', x: 1073.2, y: 340.2, w: 5.2, h: 5.0, kind: 'contact', wireId: 'KA22_AUX', regions: ['overview', 'dc24'] },
    { id: 'CT_KM24_NO7', label: 'KM24常开(487)', x: 1083.5, y: 340.2, w: 5.2, h: 5.0, kind: 'contact', wireId: 'KM24_NO', regions: ['overview', 'dc24'] },
    { id: 'CT_FA26_LD',  label: 'FA26常闭(387)', x: 1053.0, y: 347.3, w: 5.2, h: 5.0, kind: 'contact', wireId: 'FA26_NC', regions: ['overview', 'dc24'] },
    { id: 'CT_KA21_LD',  label: 'KA21常闭(387)', x: 1073.2, y: 347.3, w: 5.2, h: 5.0, kind: 'contact', wireId: 'KA21_AUX', regions: ['overview', 'dc24'] },
    { id: 'CT_KM24_NO6', label: 'KM24常开(387)', x: 1084.2, y: 347.3, w: 5.2, h: 5.0, kind: 'contact', wireId: 'KM24_NO', regions: ['overview', 'dc24'] },
    { id: 'CT_KM24_NC9', label: 'KM24常闭(45)',  x: 1054.6, y: 361.4, w: 5.2, h: 5.0, kind: 'contact', wireId: 'KM24_NC', regions: ['overview', 'dc24'] },
    { id: 'CT_KA24_LD',  label: 'KA24常闭(45)',  x: 1066.2, y: 361.4, w: 5.2, h: 5.0, kind: 'contact', wireId: 'KA24_AUX', regions: ['overview', 'dc24'] },
    { id: 'CT_KM21_NO9', label: 'KM21常开(45)',  x: 1083.2, y: 361.4, w: 5.2, h: 5.0, kind: 'contact', wireId: 'KM21_NO', regions: ['overview', 'dc24'] },
    { id: 'CT_KM24_NC8', label: 'KM24常闭(67)',  x: 1054.6, y: 369.0, w: 5.2, h: 5.0, kind: 'contact', wireId: 'KM24_NC', regions: ['overview', 'dc24'] },
    { id: 'CT_KA23_LD',  label: 'KA23常闭(67)',  x: 1066.2, y: 369.0, w: 5.2, h: 5.0, kind: 'contact', wireId: 'KA23_AUX', regions: ['overview', 'dc24'] },
    { id: 'CT_KM21_NO8', label: 'KM21常开(67)',  x: 1083.2, y: 369.0, w: 5.2, h: 5.0, kind: 'contact', wireId: 'KM21_NO', regions: ['overview', 'dc24'] },
    { id: 'CT_KM12_NC8', label: 'KM12常闭(557)', x: 1037.6, y: 376.0, w: 5.6, h: 5.0, kind: 'contact', wireId: 'KM12_NC', regions: ['overview', 'dc24'] },
    { id: 'CT_KM12_NO4', label: 'KM12常开(556)', x: 1029.0, y: 383.5, w: 5.2, h: 5.0, kind: 'contact', wireId: 'KM12_NO', regions: ['overview', 'dc24'] },
    { id: 'CT_FR14_LD',  label: 'FR14常闭(556)', x: 1049.0, y: 383.5, w: 5.6, h: 5.0, kind: 'contact', wireId: 'FR14_NC', regions: ['overview', 'dc24'] },
    { id: 'CT_KM11_NC2', label: 'KM11常闭(555)', x: 1029.0, y: 391.1, w: 5.6, h: 5.0, kind: 'contact', wireId: 'KM11_NC', regions: ['overview', 'dc24'] },
    { id: 'CT_FR12_LD',  label: 'FR12常闭(555)', x: 1063.2, y: 391.1, w: 5.6, h: 5.0, kind: 'contact', wireId: 'FR12_NC', regions: ['overview', 'dc24'] },
    { id: 'CT_KM12_NC1', label: 'KM12常闭(554)', x: 1029.0, y: 406.0, w: 5.6, h: 5.0, kind: 'contact', wireId: 'KM12_NC', regions: ['overview', 'dc24'] },
    { id: 'CT_FR11_LD',  label: 'FR11常闭(554)', x: 1063.2, y: 406.0, w: 5.6, h: 5.0, kind: 'contact', wireId: 'FR11_NC', regions: ['overview', 'dc24'] },
    { id: 'CT_FA17_LD',  label: 'FA17常闭(287)', x: 1053.0, y: 412.9, w: 5.2, h: 5.0, kind: 'contact', wireId: 'FA17_NC', regions: ['overview', 'dc24'] },
    { id: 'CT_KA12_LD',  label: 'KA12常闭(287)', x: 1073.2, y: 412.9, w: 5.2, h: 5.0, kind: 'contact', wireId: 'KA12_AUX', regions: ['overview', 'dc24'] },
    { id: 'CT_KM14_NO7', label: 'KM14常开(287)', x: 1083.2, y: 412.9, w: 5.2, h: 5.0, kind: 'contact', wireId: 'KM14_NO', regions: ['overview', 'dc24'] },
    { id: 'CT_FA16_LD',  label: 'FA16常闭(187)', x: 1053.0, y: 420.0, w: 5.2, h: 5.0, kind: 'contact', wireId: 'FA16_NC', regions: ['overview', 'dc24'] },
    { id: 'CT_KA11_LD',  label: 'KA11常闭(187)', x: 1073.2, y: 420.0, w: 5.2, h: 5.0, kind: 'contact', wireId: 'KA11_AUX', regions: ['overview', 'dc24'] },
    { id: 'CT_KM14_NO6', label: 'KM14常开(187)', x: 1083.2, y: 420.0, w: 5.2, h: 5.0, kind: 'contact', wireId: 'KM14_NO', regions: ['overview', 'dc24'] },
    { id: 'CT_KM14_NC9', label: 'KM14常闭(43)',  x: 1054.6, y: 427.5, w: 5.2, h: 5.0, kind: 'contact', wireId: 'KM14_NC', regions: ['overview', 'dc24'] },
    { id: 'CT_KA14_LD',  label: 'KA14常闭(43)',  x: 1066.2, y: 427.5, w: 5.2, h: 5.0, kind: 'contact', wireId: 'KA14_AUX', regions: ['overview', 'dc24'] },
    { id: 'CT_KM11_NO9', label: 'KM11常开(43)',  x: 1083.2, y: 427.5, w: 5.2, h: 5.0, kind: 'contact', wireId: 'KM11_NO', regions: ['overview', 'dc24'] },
    { id: 'CT_KM14_NC8', label: 'KM14常闭(63)',  x: 1054.6, y: 434.6, w: 5.2, h: 5.0, kind: 'contact', wireId: 'KM14_NC', regions: ['overview', 'dc24'] },
    { id: 'CT_KA13_LD',  label: 'KA13常闭(63)',  x: 1066.2, y: 434.6, w: 5.2, h: 5.0, kind: 'contact', wireId: 'KA13_AUX', regions: ['overview', 'dc24'] },
    { id: 'CT_KM11_NO8', label: 'KM11常开(63)',  x: 1083.2, y: 434.6, w: 5.2, h: 5.0, kind: 'contact', wireId: 'KM11_NO', regions: ['overview', 'dc24'] },

    // PLC1 右下角 KM16~KM29 运行反馈辅助常开触点 (500~507)
    { id: 'CT_KM27_FB', label: 'KM27常开(507)', x: 1019.0, y: 478.2, w: 7.0, h: 5.0, kind: 'contact', wireId: 'KM27_AUX', regions: ['overview', 'dc24'] },
    { id: 'CT_KM26_FB', label: 'KM26常开(506)', x: 1019.0, y: 485.5, w: 7.0, h: 5.0, kind: 'contact', wireId: 'KM26_AUX', regions: ['overview', 'dc24'] },
    { id: 'CT_KM17_FB', label: 'KM17常开(505)', x: 1019.0, y: 492.6, w: 7.0, h: 5.0, kind: 'contact', wireId: 'KM17_AUX', regions: ['overview', 'dc24'] },
    { id: 'CT_KM16_FB', label: 'KM16常开(504)', x: 1019.0, y: 500.2, w: 7.0, h: 5.0, kind: 'contact', wireId: 'KM16_AUX', regions: ['overview', 'dc24'] },
    { id: 'CT_KM29_FB', label: 'KM29常开(503)', x: 1019.0, y: 507.1, w: 7.0, h: 5.0, kind: 'contact', wireId: 'KM29_AUX', regions: ['overview', 'dc24'] },
    { id: 'CT_KM28_FB', label: 'KM28常开(502)', x: 1019.0, y: 514.4, w: 7.0, h: 5.0, kind: 'contact', wireId: 'KM28_AUX', regions: ['overview', 'dc24'] },
    { id: 'CT_KM19_FB', label: 'KM19常开(501)', x: 1019.0, y: 521.6, w: 7.0, h: 5.0, kind: 'contact', wireId: 'KM19_AUX', regions: ['overview', 'dc24'] },
    { id: 'CT_KM18_FB', label: 'KM18常开(500)', x: 1019.0, y: 529.2, w: 7.0, h: 5.0, kind: 'contact', wireId: 'KM18_AUX', regions: ['overview', 'dc24'] },

    // PLC1 左侧 IN 06CH 可直接点击按钮/开关触点 (SB3/524、SA1/523、SA2/520 — 置于 PLC1/线层上方!)
    { id: 'SB3_PLC', label: 'SB3 紧急断电触点 (524)', x: 933.6, y: 251.8, w: 13.4, h: 6.1, kind: 'pushbtn', sig: 'sb3Tripped', action: 'sb3:toggle', danger: true, regions: ['overview', 'dc24'] },
    { id: 'SA1_PLC', label: 'SA1 3-4 自动供电触点 (523)', x: 927.0, y: 258.9, w: 12.2, h: 4.1, kind: 'pushbtn', sig: 'in_523', action: 'sa1:toggle_auto', regions: ['overview', 'dc24'] },
    { id: 'SA2_PLC', label: 'SA2 5-6 空调自动触点 (520)', x: 927.0, y: 277.1, w: 12.2, h: 4.0, kind: 'pushbtn', sig: 'in_520', action: 'sa2:toggle_auto', regions: ['overview', 'dc24'] },

    // 4A / Row E 按钮 (SB5 置于 LOAD_LIGHT_BOX 之后防止被遮挡!)
    { id: 'SB2', label: 'SB2 供电请求按钮', x: 525.5, y: 145.2, w: 8.5, h: 11.8, kind: 'pushbtn', sig: 'sb2Active', action: 'sb2:toggle', regions: ['overview', 'dc110_ctrl'] },
    { id: 'SB5', label: 'SB5 制动故障声光试验按钮', x: 572.5, y: 702.2, w: 26.5, h: 10.0, kind: 'pushbtn', sig: 'sb5Alarm', action: 'sb5:toggle', regions: ['overview', 'dc110_load'] },

    // PLC1 左侧并联 KA24/KA23/KA14/KA13 故障触点
    { id: 'CT_KA24_IN', label: 'KA24(529)', x: 931.0, y: 224.2, w: 5.0, h: 4.4, kind: 'contact', wireId: 'KA24_AUX', regions: ['overview', 'dc24'] },
    { id: 'CT_KA23_IN', label: 'KA23(528)', x: 931.0, y: 230.3, w: 5.0, h: 4.4, kind: 'contact', wireId: 'KA23_AUX', regions: ['overview', 'dc24'] },
    { id: 'CT_KA14_IN', label: 'KA14(527)', x: 931.0, y: 236.6, w: 5.0, h: 4.4, kind: 'contact', wireId: 'KA14_AUX', regions: ['overview', 'dc24'] },
    { id: 'CT_KA13_IN', label: 'KA13(526)', x: 931.0, y: 242.8, w: 5.0, h: 4.4, kind: 'contact', wireId: 'KA13_AUX', regions: ['overview', 'dc24'] },

    // 动力回路热继电器 FA / FR (AC380V 机组1 & 机组2)
    { id: 'CT_FA17_P', label: 'FA17 热继电器(压机1-2)', x: 482.2, y: 263.5, w: 14.5, h: 9.2, kind: 'contact', wireId: 'FA17_NC', regions: ['overview', 'ac380'] },
    { id: 'CT_FA16_P', label: 'FA16 热继电器(压机1-1)', x: 509.4, y: 263.5, w: 14.5, h: 9.2, kind: 'contact', wireId: 'FA16_NC', regions: ['overview', 'ac380'] },
    { id: 'CT_FR14_P', label: 'FR14 热继电器(冷凝14)', x: 549.6, y: 263.5, w: 14.5, h: 9.2, kind: 'contact', wireId: 'FR14_NC', regions: ['overview', 'ac380'] },
    { id: 'CT_FR12_P', label: 'FR12 热继电器(强风1)', x: 577.4, y: 263.5, w: 14.5, h: 9.2, kind: 'contact', wireId: 'FR12_NC', regions: ['overview', 'ac380'] },
    { id: 'CT_FR11_P', label: 'FR11 热继电器(弱风1)', x: 596.8, y: 263.5, w: 14.5, h: 9.2, kind: 'contact', wireId: 'FR11_NC', regions: ['overview', 'ac380'] },
    { id: 'CT_FA27_P', label: 'FA27 热继电器(压机2-2)', x: 531.5, y: 403.5, w: 14.5, h: 9.2, kind: 'contact', wireId: 'FA27_NC', regions: ['overview', 'ac380'] },
    { id: 'CT_FA26_P', label: 'FA26 热继电器(压机2-1)', x: 558.7, y: 403.5, w: 14.5, h: 9.2, kind: 'contact', wireId: 'FA26_NC', regions: ['overview', 'ac380'] },
    { id: 'CT_FR24_P', label: 'FR24 热继电器(冷凝24)', x: 599.3, y: 403.5, w: 14.5, h: 9.2, kind: 'contact', wireId: 'FR24_NC', regions: ['overview', 'ac380'] },
    { id: 'CT_FR22_P', label: 'FR22 热继电器(强风2)', x: 626.8, y: 403.5, w: 14.5, h: 9.2, kind: 'contact', wireId: 'FR22_NC', regions: ['overview', 'ac380'] },
    { id: 'CT_FR21_P', label: 'FR21 热继电器(弱风2)', x: 646.4, y: 403.5, w: 14.5, h: 9.2, kind: 'contact', wireId: 'FR21_NC', regions: ['overview', 'ac380'] },

    // HL1~HL3 指示灯辅助触点 (6D)
    { id: 'CT_HL_KA10', label: 'KA10常开(HL1)', x: 720.8, y: 480.5, w: 5.8, h: 11.0, kind: 'contact', wireId: 'KA10_AUX', regions: ['overview', 'dc110_ctrl'] },
    { id: 'CT_HL_KA20', label: 'KA20常开(HL2)', x: 743.0, y: 480.5, w: 5.8, h: 11.0, kind: 'contact', wireId: 'KA20_AUX', regions: ['overview', 'dc110_ctrl'] },
    { id: 'CT_HL_KM11', label: 'KM11常开(HL3)', x: 758.5, y: 470.0, w: 4.4, h: 8.0, kind: 'contact', wireId: 'KM11_NO', regions: ['overview', 'dc110_ctrl'] },
    { id: 'CT_HL_KM12', label: 'KM12常开(HL3)', x: 765.5, y: 470.0, w: 4.4, h: 8.0, kind: 'contact', wireId: 'KM12_NO', regions: ['overview', 'dc110_ctrl'] },
    { id: 'CT_HL_KM21', label: 'KM21常开(HL3)', x: 773.0, y: 470.0, w: 4.4, h: 8.0, kind: 'contact', wireId: 'KM21_NO', regions: ['overview', 'dc110_ctrl'] },
    { id: 'CT_HL_KM22', label: 'KM22常开(HL3)', x: 780.1, y: 470.0, w: 4.4, h: 8.0, kind: 'contact', wireId: 'KM22_NO', regions: ['overview', 'dc110_ctrl'] },

    // 采样熔断器 / 限流电阻 / 隔离二极管 (改进一: 全部 FU* 熔断器可点击设故障!)
    { id: 'FU7_FUSE', label: 'FU7 (1A) I路负极采样保险', x: 281.8, y: 63.0, w: 3.4, h: 6.5, kind: 'fuse', wireId: 'FU7_FUSE', regions: ['overview', 'dc600', 'dc12'] },
    { id: 'FU35_FUSE', label: 'FU35 (1A) I路对地正极保险', x: 313.3, y: 63.2, w: 3.4, h: 6.5, kind: 'fuse', wireId: 'FU35_FUSE', regions: ['overview', 'dc600', 'dc12'] },
    { id: 'FU37_FUSE', label: 'FU37 (1A) I路对地PE保险', x: 320.2, y: 63.2, w: 3.4, h: 6.5, kind: 'fuse', wireId: 'FU37_FUSE', regions: ['overview', 'dc600', 'dc12'] },
    { id: 'FU8_FUSE', label: 'FU8 (1A) II路负极采样保险', x: 281.8, y: 103.4, w: 3.4, h: 6.5, kind: 'fuse', wireId: 'FU8_FUSE', regions: ['overview', 'dc600', 'dc12'] },
    { id: 'FU36_FUSE', label: 'FU36 (1A) II路对地正极保险', x: 313.3, y: 103.6, w: 3.4, h: 6.5, kind: 'fuse', wireId: 'FU36_FUSE', regions: ['overview', 'dc600', 'dc12'] },
    { id: 'FU38_FUSE', label: 'FU38 (1A) II路对地PE保险', x: 320.2, y: 103.6, w: 3.4, h: 6.5, kind: 'fuse', wireId: 'FU38_FUSE', regions: ['overview', 'dc600', 'dc12'] },
    { id: 'FU20_BOX', label: 'FU20 (1A) 逆变1 U相采样保险', x: 230.6, y: 175.9, w: 6.8, h: 3.4, kind: 'fuse', wireId: 'FU20_FUSE', regions: ['overview', 'dc600', 'ac380', 'dc12'] },
    { id: 'FU21_BOX', label: 'FU21 (1A) 逆变1 W相采样保险', x: 230.6, y: 187.1, w: 6.8, h: 3.4, kind: 'fuse', wireId: 'FU21_FUSE', regions: ['overview', 'dc600', 'ac380', 'dc12'] },
    { id: 'FU22_BOX', label: 'FU22 (1A) 逆变2 U相采样保险', x: 234.5, y: 246.8, w: 6.8, h: 3.4, kind: 'fuse', wireId: 'FU22_FUSE', regions: ['overview', 'dc600', 'ac380', 'dc12'] },
    { id: 'FU23_BOX', label: 'FU23 (1A) 逆变2 W相采样保险', x: 234.5, y: 258.0, w: 6.8, h: 3.4, kind: 'fuse', wireId: 'FU23_FUSE', regions: ['overview', 'dc600', 'ac380', 'dc12'] },
    { id: 'R1_BOX', label: 'R1 绝缘自检限流电阻', x: 425.3, y: 64.2, w: 9.0, h: 4.0, kind: 'fuse', wireId: 'R1_RES', regions: ['overview', 'dc600'] },
    { id: 'VD1_BOX', label: 'VD1 供电请求二极管', x: 503.0, y: 145.2, w: 6.2, h: 6.0, kind: 'fuse', wireId: 'VD1_DIODE', regions: ['overview', 'dc110_ctrl'] },
    { id: 'FU10_BOX', label: 'FU10 (1A) 蓄电池采样保险', x: 184.7, y: 622.0, w: 3.6, h: 5.8, kind: 'fuse', wireId: 'FU10_FUSE', regions: ['overview', 'dc110_load'] },
    { id: 'FU41_BOX', label: 'FU41 (1A) 正对地采样保险', x: 196.7, y: 648.4, w: 3.6, h: 5.5, kind: 'fuse', wireId: 'FU41_FUSE', regions: ['overview', 'dc110_load'] },
    { id: 'FU9_BOX', label: 'FU9 (1A) 母线采样保险', x: 226.9, y: 649.3, w: 3.6, h: 5.2, kind: 'fuse', wireId: 'FU9_FUSE', regions: ['overview', 'dc110_load'] },
    { id: 'VD3_BOX', label: 'VD3 侧灯电源二极管', x: 955.2, y: 620.8, w: 6.8, h: 6.2, kind: 'fuse', wireId: 'VD3_DIODE', regions: ['overview', 'dc110_load'] },

    // DL代理节点 / 蓄电池 / 电力连接器 DLC1/DLC2 动态在线框
    { id: 'DL_NODE', label: 'DL 代理节点 (列车网)', x: 1117.8, y: 639.9, w: 22.0, h: 19.0, kind: 'hmi', sig: 'trainNetOk', regions: ['overview', 'dc110_load'] },
    { id: 'BATT_BOX', label: '蓄电池组 (DC110V)', x: 58.8, y: 321.6, w: 18.0, h: 30.4, kind: 'hmi', sig: 'battOk', regions: ['overview', 'dc600', 'ac_neutral'] },
    { id: 'DLC1_BOX', label: 'I路电力连接器', x: 98.5, y: 57.1, w: 27.4, h: 30.0, kind: 'hmi', sig: 'dlc1Ok', regions: ['overview', 'dc600'] },
    { id: 'DLC2_BOX', label: 'II路电力连接器', x: 98.5, y: 95.5, w: 28.2, h: 27.3, kind: 'hmi', sig: 'dlc2Ok', regions: ['overview', 'dc600'] }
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
    { id: 'U34', x: 222, y: 511.7, label: 'U34', regions: ['ac380'] },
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

  // ==================== 全图动态信号连线 (驱动自 result.cadSignals，让整张图纸每一根线都活起来!) ====================
  var SIGNAL_WIRES = [];
  function addSig(sig, pts, color, regions, label, wireId, width, noAnim) {
    SIGNAL_WIRES.push({ sig: sig, pts: pts, color: color, regions: regions, label: label, wireId: wireId, width: width || 1.0, noAnim: !!noAnim });
  }
  var R_CTRL = ['overview', 'dc110_ctrl'];
  var R_PLC = ['overview', 'dc24'];
  var R_C_P = ['overview', 'dc110_ctrl', 'dc24'];
  var R_600 = ['overview', 'dc600'];
  var R_12 = ['overview', 'dc600', 'dc12'];
  var R_LOAD = ['overview', 'dc110_load'];
  var R_JYJC = ['overview', 'dc600', 'dc110_load', 'dc110_ctrl'];

  // Q44(40A) 应急供电旁路 (问题八: Q30断开且Q44闭合时, +110 → Q44向上 → 顶母排越过Q30/KM4 → 向下接入+121!)
  addSig('q44BypassOk', [[99.5, 631.2], [99.5, 644.3]], '#ef4444', R_LOAD, 'Q44 应急进线 (+110→Q44)', '+110', 1.65);
  addSig('q44BypassOk', [[99.5, 610.9], [99.5, 627.6]], '#ef4444', R_LOAD, 'Q44 应急出线向上', null, 1.65);
  addSig('q44BypassOk', [[99.6, 610.9], [151.0, 610.9]], '#ef4444', R_LOAD, 'Q44 应急顶母排(左)', null, 1.65);
  addSig('q44BypassOk', [[158.4, 610.9], [252.1, 610.9]], '#ef4444', R_LOAD, 'Q44 应急顶母排(越过KM4)', null, 1.65);
  addSig('q44BypassOk', [[252.2, 610.9], [252.2, 618.8]], '#ef4444', R_LOAD, 'Q44 应急汇入+121', '+121', 1.65);

  // 1) 顶部传感器 JK1/2/11/12 + JYJC + JK8/SB1/R1 绝缘自检完整回路 (改进一: 全部传感器引线与FU5/7/35/37/6/8/36/38可点击!)
  addSig('l1SenseOk', [[276.5, 54.8], [276.5, 73.9]], '#ef4444', R_12, '+613 (JK1正→FU5)', 'FU5_FUSE', 1.0);
  addSig('fu7Ok', [[283.5, 54.8], [283.5, 81.1]], '#38bdf8', R_12, '-613 (JK1负→FU7)', 'FU7_FUSE', 1.0);
  addSig('l2SenseOk', [[276.5, 95.2], [276.5, 112.8]], '#ef4444', R_12, '+623 (JK2正→FU6)', 'FU6_FUSE', 1.0);
  addSig('fu8Ok', [[283.5, 95.2], [283.5, 120.2]], '#38bdf8', R_12, '-623 (JK2负→FU8)', 'FU8_FUSE', 1.0);
  addSig('fu35Ok', [[315.0, 55.0], [315.0, 74.2]], '#ef4444', R_12, '+614 (JK11正→FU35)', 'FU35_FUSE', 1.0);
  addSig('fu37Ok', [[321.9, 55.0], [321.9, 71.8]], '#38bdf8', R_12, '-614 (JK11负→FU37)', 'FU37_FUSE', 1.0);
  addSig('fu36Ok', [[315.0, 95.4], [315.0, 113.0]], '#ef4444', R_12, '+624 (JK12正→FU36)', 'FU36_FUSE', 1.0);
  addSig('fu38Ok', [[321.9, 95.4], [321.9, 111.5]], '#38bdf8', R_12, '-624 (JK12负→FU38)', 'FU38_FUSE', 1.0);
  // JK1 / JK11 / JK2 / JK12 ±12V 与输出信号线 (点击任意线打开对应JK传感器故障弹窗)
  [['JK1_FAULT', 270.8, 275.0, 49.4, 53.0, 285.0, 288.4, 49.0, 53.0, 'a1', 'JK1'],
   ['JK11_FAULT', 309.2, 313.5, 49.6, 53.3, 323.4, 327.0, 49.4, 53.2, 'a18', 'JK11'],
   ['JK2_FAULT', 270.8, 275.0, 89.8, 93.4, 285.0, 289.2, 89.4, 93.2, 'a2', 'JK2'],
   ['JK12_FAULT', 309.2, 313.5, 90.0, 93.6, 323.4, 327.0, 89.6, 93.6, 'a19', 'JK12']].forEach(function (j) {
    addSig('dc12Ok', [[j[1], j[3]], [j[2], j[3]]], '#f472b6', R_12, j[10] + ' +12V', j[0], 0.85, true);
    addSig('dc12Ok', [[j[1], j[4]], [j[2], j[4]]], '#a78bfa', R_12, j[10] + ' -12V', j[0], 0.85, true);
    addSig(j[9], [[j[5], j[7]], [j[6], j[7]]], '#2dd4bf', R_12, j[10] + ' ' + j[9].toUpperCase(), j[0], 0.85, true);
    var agndEndX = j[0] === 'JK12_FAULT' ? 325.4 : j[6];
    addSig('dc12Ok', [[j[5], j[8]], [agndEndX, j[8]]], '#38bdf8', R_12, j[10] + ' AGND', j[0], 0.85, true);
  });
  addSig('dc600BusOk', [[366.2, 74.0], [366.2, 113.0]], '#ef4444', R_600, '+600 KM1/KM2汇流', null, 1.15);
  addSig('dc600BusOk', [[373.4, 81.2], [373.4, 120.2]], '#38bdf8', R_600, '-600 KM1/KM2汇流', null, 1.15);
  addSig('insulTest', [[369.6, 53.1], [369.6, 66.1]], '#f59e0b', R_600, 'SB1供电', null, 1.1);
  addSig('insulTest', [[416.3, 66.2], [425.3, 66.2]], '#f59e0b', R_600, '+118→R1', '+118', 1.1);
  addSig('insulTest', [[434.4, 66.2], [445.2, 66.2], [445.2, 53.6]], '#38bdf8', R_600, 'R1→-111', null, 1.1);
  addSig('main113Ok', [[384.8, 103.2], [396.6, 103.2]], '#ef4444', R_JYJC, 'JYJC +113', '+113', 1.15);
  addSig('main113Ok', [[384.8, 109.3], [396.6, 109.3]], '#38bdf8', R_JYJC, 'JYJC -111', '-111', 1.15);
  addSig('jyjc190Ok', [[384.8, 115.2], [396.6, 115.2]], '#f59e0b', R_JYJC, 'JYJC +190', null, 1.05);
  addSig('jyjc190Ok', [[384.8, 115.2], [384.8, 129.2], [493.7, 129.2]], '#f59e0b', ['overview', 'dc600', 'dc110_ctrl'], '+190 绝缘信号→SA1(9)', null, 1.0);
  addSig('dc12Ok', [[404.5, 87.4], [404.5, 100.9]], '#2dd4bf', R_12, 'JK8 A20', 'JK8_FAULT', 0.9, true);
  addSig('dc12Ok', [[408.1, 87.4], [408.1, 100.9]], '#f472b6', R_12, 'JK8 +12V', 'JK8_FAULT', 0.9, true);
  addSig('dc12Ok', [[411.7, 87.4], [411.7, 100.9]], '#38bdf8', R_12, 'JK8 AGND', 'JK8_FAULT', 0.9, true);
  addSig('dc12Ok', [[415.3, 87.4], [415.3, 100.9]], '#a78bfa', R_12, 'JK8 -12V', 'JK8_FAULT', 0.9, true);
  addSig('a12', [[422.7, 109.2], [429.6, 109.2]], '#2dd4bf', R_JYJC, 'A12 DC600V漏电流信号', null, 1.05);
  addSig('dc600BusOk', [[444.5, 74.0], [444.5, 157.2]], '#ef4444', R_600, '+600→JK3', null, 1.1);
  // Q15 / Q16 顶部供电母线 (+600/-600 下引至 FU1/FU2/Q15/Q16)
  addSig('dc600BusOk', [[300.3, 157.2], [444.5, 157.2]], '#ef4444', R_600, '+600 客室电热母线', '+600', 1.15);
  addSig('dc600BusOk', [[454.1, 81.2], [454.1, 166.1]], '#38bdf8', R_600, '-600 客室电热母线', '-600', 1.15);
  addSig('dc600BusOk', [[341.7, 157.2], [341.7, 181.0]], '#ef4444', R_600, '+600→FU1', null, 1.05);
  addSig('dc600BusOk', [[353.3, 166.1], [353.3, 232.9]], '#38bdf8', R_600, '-600→Q15', null, 1.05);
  addSig('dc600BusOk', [[390.5, 157.2], [390.5, 180.5]], '#ef4444', R_600, '+600→FU2', null, 1.05);
  addSig('dc600BusOk', [[402.1, 166.1], [402.1, 232.9]], '#38bdf8', R_600, '-600→Q16', null, 1.05);

  // 2) SA1 进线端 + 严格按触点黑点导通的 5 对触点行 (自动=3-4/5-6/9-10, 试验I=1-2, 试验II=7-8)
  addSig('plcAlive', [[488.9, 105.9], [493.6, 105.9]], '#38bdf8', R_CTRL, '+24V→SA1(3)', '+24V', 1.0);
  addSig('bus111AOk', [[486.3, 121.2], [493.6, 121.2]], '#ef4444', R_CTRL, '+111A→SA1(7)', '+111A', 1.0);
  addSig('sa1_12', [[494.9, 97.9], [532.2, 97.9]], '#ef4444', R_CTRL, 'SA1 1-2 试验I路(DC110V)', null, 1.05);
  addSig('sa1_34', [[494.8, 105.9], [532.2, 105.9]], '#38bdf8', R_CTRL, 'SA1 3-4 自动位(DC24V)', null, 1.05);
  addSig('in_523', [[533.4, 105.9], [541.7, 105.9]], '#38bdf8', R_CTRL, '523 自动供电反馈', null, 1.0);
  addSig('sa1_56', [[494.9, 113.7], [532.2, 113.7]], '#f59e0b', R_CTRL, 'SA1 5-6 自动位(+190 DC110V)', null, 1.05);
  addSig('sa1_56', [[533.4, 113.8], [539.3, 113.8]], '#f59e0b', R_CTRL, '540C SA1-6', null, 1.0);
  addSig('sa1_78', [[494.9, 121.3], [532.3, 121.3]], '#ef4444', R_CTRL, 'SA1 7-8 试验II路(DC110V)', null, 1.05);
  addSig('sa1_910', [[494.9, 129.2], [532.2, 129.2]], '#f59e0b', R_CTRL, 'SA1 9-10 自动位(+190 DC110V)', null, 1.05);
  addSig('sa1_910', [[533.5, 129.2], [541.7, 129.2]], '#f59e0b', R_CTRL, '541C SA1-10', null, 1.0);

  // SA2 左侧常带进线端 + 严格按触点黑点导通 (自动=3-4 DC110V/5-6 DC24V, 试验冷=1-2/9-10, 试验暖=7-8/11-12)
  addSig('hvacCtrlOk', [[661.4, 75.1], [661.4, 180.7]], '#ef4444', R_C_P, '+112 SA2/Q41/Q42母线', '+112', 1.1);
  addSig('hvacCtrlOk', [[660.8, 82.1], [684.2, 82.1]], '#ef4444', R_C_P, '+112→SA2(3) DC110V', '+112', 1.0);
  addSig('plcAlive', [[672.8, 88.7], [684.3, 88.7]], '#38bdf8', R_C_P, '+24V→SA2(5) DC24V', '+24V', 1.0);
  addSig('hvacCtrlOk', [[660.9, 96.2], [684.2, 96.2]], '#ef4444', R_C_P, '+112→SA2(7) DC110V', '+112', 1.0);
  addSig('hvacCtrlOk', [[660.9, 102.7], [684.2, 102.7]], '#ef4444', R_C_P, '+112→SA2(9) DC110V', '+112', 1.0);
  addSig('hvacCtrlOk', [[660.8, 108.6], [684.2, 108.6]], '#ef4444', R_C_P, '+112→SA2(11) DC110V', '+112', 1.0);
  addSig('hvacCtrlOk', [[661.5, 160.1], [683.1, 160.1]], '#ef4444', R_C_P, '+112→Q41', '+112', 1.0);
  addSig('hvacCtrlOk', [[661.5, 180.7], [683.1, 180.7]], '#ef4444', R_C_P, '+112→Q42', '+112', 1.0);
  addSig('hw_400', [[685.6, 75.1], [736.6, 75.1]], '#ef4444', R_C_P, 'SA2 1-2 试验冷(DC110V)', null, 1.05);
  addSig('hw_400', [[737.9, 75.2], [794.8, 75.2]], '#f59e0b', R_C_P, '400 试验冷工况母线', null, 1.05);
  addSig('hw_401', [[685.6, 82.1], [736.6, 82.1]], '#ef4444', R_C_P, 'SA2 3-4 自动位(DC110V)', null, 1.05);
  addSig('hw_401', [[737.9, 82.1], [752.3, 82.1]], '#ef4444', R_C_P, '401 自动空调允许(DC110V)', null, 1.05);
  addSig('hw_520', [[685.6, 88.7], [736.6, 88.7]], '#38bdf8', R_C_P, 'SA2 5-6 自动位(DC24V)', null, 1.05);
  addSig('hw_520', [[737.9, 88.7], [751.5, 88.7]], '#38bdf8', R_C_P, '520 空调自动信号(DC24V)', null, 1.05);
  addSig('hw_402', [[685.6, 96.1], [736.6, 96.1]], '#fb923c', R_C_P, 'SA2 7-8 试验暖(DC110V)', null, 1.05);
  addSig('hw_402', [[737.9, 96.1], [759.1, 96.1]], '#fb923c', R_C_P, '402 试验暖→KA3', null, 1.1);
  addSig('hw_403', [[685.6, 102.7], [736.6, 102.7]], '#22c55e', R_C_P, 'SA2 9-10 试验冷(DC110V)', null, 1.05);
  addSig('hw_403', [[737.9, 102.7], [759.1, 102.7]], '#22c55e', R_C_P, '403 试验冷→KA4', null, 1.1);
  addSig('hw_404', [[685.6, 108.6], [736.6, 108.6]], '#fb923c', R_C_P, 'SA2 11-12 试验暖(DC110V)', null, 1.05);
  addSig('hw_404', [[737.9, 108.6], [752.1, 108.6]], '#fb923c', R_C_P, '404 试验暖弱风母线', null, 1.05);
  addSig('hw_404', [[752.1, 108.6], [752.1, 145.4], [795.0, 145.5]], '#fb923c', R_C_P, '404 试验暖弱风母线', null, 1.0);
  addSig('ka3On', [[769.5, 96.3], [777.2, 96.3]], '#38bdf8', R_C_P, 'KA3 -112', '-112', 0.95);
  addSig('ka4On', [[769.5, 102.9], [773.9, 102.9]], '#38bdf8', R_C_P, 'KA4 -112', '-112', 0.95);
  addSig('ka34Ret', [[774.0, 96.3], [774.0, 102.8]], '#38bdf8', R_C_P, 'KA3/KA4 -112公共回流', '-112', 0.95);
  addSig('q41On', [[690.5, 160.3], [795.0, 160.3]], '#f59e0b', R_C_P, '405 试验半工况1', null, 1.0);
  addSig('q42On', [[690.5, 180.9], [795.0, 180.9]], '#f59e0b', R_C_P, '406 试验半工况2', null, 1.0);
  // KA4 8 路硬接线输出 (制冷，绑定问题十独立故障ID)
  [['hw_555', 75.3, '555 强风1', 'KA4_555'], ['hw_565', 81.9, '565 强风2', 'KA4_565'], ['hw_556', 87.9, '556 冷凝风机1', 'KA4_556'], ['hw_566', 94.0, '566 冷凝风机2', 'KA4_566'],
   ['hw_187', 100.6, '187 制冷1-1', 'KA4_187'], ['hw_387', 106.5, '387 制冷2-1', 'KA4_387'], ['hw_287', 114.2, '287 制冷1-2', 'KA4_287'], ['hw_487', 120.7, '487 制冷2-2', 'KA4_487']]
    .forEach(function (it) { addSig(it[0], [[800.7, it[1]], [820.9, it[1]]], '#22c55e', R_C_P, it[2], it[3], 1.05); });
  // KA3 8 路硬接线输出 (制暖，绑定问题十独立故障ID)
  [['hw_554', 145.6, '554 弱风1', 'KA3_554'], ['hw_564', 151.7, '564 弱风2', 'KA3_564'], ['hw_63', 160.3, '63 制暖1-1', 'KA3_63'], ['hw_67', 166.8, '67 制暖2-1', 'KA3_67'],
   ['hw_557', 173.4, '557 客室电热I', 'KA3_557'], ['hw_43', 180.9, '43 制暖1-2', 'KA3_43'], ['hw_45', 188.7, '45 制暖2-2', 'KA3_45'], ['hw_567', 195.5, '567 客室电热II', 'KA3_567']]
    .forEach(function (it) { addSig(it[0], [[800.7, it[1]], [820.9, it[1]]], '#fb923c', R_C_P, it[2], it[3], 1.05); });

  // 3) 右上角保护开关 FT/FP 与 ST(PT100)
  [[880.8, 892.3, 'ft14_ok', 'FT14'], [901.0, 912.5, 'ft13_ok', 'FT13'], [922.1, 933.6, 'fp12_ok', 'FP12'], [943.8, 955.4, 'fp11_ok', 'FP11']].forEach(function (g) {
    addSig(g[2], [[g[0], 57.8], [g[0], 75.8]], '#22c55e', R_PLC, g[3], null, 0.95);
    addSig(g[2], [[g[1], 57.8], [g[1], 75.8]], '#22c55e', R_PLC, g[3], null, 0.95);
  });
  [[1037.1, 1048.6, 'ft24_ok', 'FT24'], [1057.3, 1068.8, 'ft23_ok', 'FT23'], [1078.3, 1089.9, 'fp22_ok', 'FP22'], [1100.1, 1111.7, 'fp21_ok', 'FP21']].forEach(function (g) {
    addSig(g[2], [[g[0], 66.0], [g[0], 84.1]], '#22c55e', R_PLC, g[3], null, 0.95);
    addSig(g[2], [[g[1], 66.0], [g[1], 84.1]], '#22c55e', R_PLC, g[3], null, 0.95);
  });
  [970.5, 977.2, 984.0].forEach(function (px) {
    addSig('pt100Ok', [[px, 70.0], [px, 89.7]], '#2dd4bf', R_PLC, 'ST PT100引线', 'PT100_WA', 0.95);
  });
  addSig('pt100Ok', [[991.1, 70.0], [991.1, 82.2]], '#2dd4bf', R_PLC, 'ST PT100引线', 'PT100_WA', 0.95);

  // 4) PLC1 左侧全部数字量输入 (IN 07CH / IN 06CH，精确在触点处分段!) + 全部 16 路模拟量 + ST + ±24V
  addSig('plcAlive', [[921.6, 121.9], [921.6, 193.6]], '#ef4444', R_PLC, 'PLC1 +24V输入公共线(上)', '+24V', 1.05);
  addSig('plcAlive', [[921.6, 208.5], [921.6, 279.1]], '#ef4444', R_PLC, 'PLC1 +24V输入公共线(下)', '+24V', 1.05);
  [
    ['in_576', 157.5, 940.0, 944.4, '576 逆变器减载', '#f59e0b', null],
    ['in_575', 163.8, 940.0, 944.4, '575 充电机故障', '#ef4444', null],
    ['in_574', 169.4, 940.7, 945.6, '574 逆变器2故障', '#ef4444', null],
    ['in_573', 175.4, 940.7, 945.6, '573 逆变器1故障', '#ef4444', null],
    ['in_572', 181.5, 940.7, 945.6, '572 充电机正常', '#22c55e', null],
    ['in_571', 187.6, 940.7, 945.6, '571 逆变器2正常', '#22c55e', null],
    ['in_570', 193.6, 940.7, 945.6, '570 逆变器1正常', '#22c55e', null],
    ['in_531', 211.5, 940.0, 944.5, '531 2号冷凝故障', '#ef4444', 'FR24_NC'],
    ['in_530', 217.4, 940.0, 944.5, '530 1号冷凝故障', '#ef4444', 'FR14_NC'],
    ['in_529', 223.8, 940.0, 944.5, '529 制冷2-2故障', '#ef4444', 'HVAC_LP4_LEAK'],
    ['in_528', 229.9, 939.9, 944.3, '528 制冷2-1故障', '#ef4444', 'HVAC_LP3_LEAK'],
    ['in_527', 236.1, 940.0, 944.5, '527 制冷1-2故障', '#ef4444', 'HVAC_LP2_LEAK'],
    ['in_526', 242.2, 940.0, 944.5, '526 制冷1-1故障', '#ef4444', 'HVAC_LP1_LEAK'],
    ['in_524', 254.9, 938.0, 942.8, '524 紧急断电SB3', '#ef4444', null],
    ['in_523', 261.0, 927.7, 938.5, '523 自动供电', '#22c55e', null],
    ['in_522', 266.6, 940.0, 945.6, '522 II路供电', '#22c55e', null],
    ['in_521', 272.5, 940.0, 945.6, '521 I路供电', '#22c55e', 'KM1_AUX_FB'],
    ['in_520', 279.2, 927.8, 938.5, '520 空调自动', '#38bdf8', null]
  ].forEach(function (it) {
    addSig('plcAlive', [[921.6, it[1]], [it[2], it[1]]], '#ef4444', R_PLC, '+24V→' + it[4], null, 0.9);
    addSig(it[0], [[it[3], it[1]], [960.4, it[1]]], it[5], R_PLC, it[4], it[6], 0.95);
  });
  addSig('plcAlive', [[924.8, 200.7], [960.4, 200.7]], '#38bdf8', R_PLC, '-24V COM', null, 0.95);
  addSig('plcAlive', [[924.8, 286.5], [960.4, 286.5]], '#38bdf8', R_PLC, '-24V', null, 0.95);
  // KA24/KA23/KA14/KA13 并联故障输入支路
  [
    ['ka24Fault', 227.0, 223.7, 'KA24→529'],
    ['ka23Fault', 233.1, 229.8, 'KA23→528'],
    ['ka14Fault', 239.4, 236.1, 'KA14→527'],
    ['ka13Fault', 245.6, 242.3, 'KA13→526']
  ].forEach(function (br) {
    addSig('plcAlive', [[921.7, br[1]], [932.3, br[1]]], '#ef4444', R_PLC, '+24V→' + br[3], null, 0.85);
    addSig(br[0], [[935.0, br[1]], [948.7, br[1]]], '#ef4444', R_PLC, br[3], null, 0.85);
    addSig(br[0], [[948.7, br[2]], [948.7, br[1]]], '#ef4444', R_PLC, br[3], null, 0.85);
  });
  // AGND + 16 路模拟量 A16..A1
  addSig('dc12Ok', [[951.2, 294.5], [951.2, 494.3]], '#a78bfa', R_PLC, 'AGND 模拟量参考', 'AGND', 0.9, true);
  [['a16', 309.5, 'A16 逆变2 V2-W2'], ['a15', 322.2, 'A15 逆变2 U2-V2'], ['a14', 334.5, 'A14 逆变1 V1-W1'], ['a13', 346.7, 'A13 逆变1 U1-V1'],
   ['a12', 358.8, 'A12 DC600V漏电流'], ['a11', 371.0, 'A11 机组2 W相电流'], ['a10', 383.1, 'A10 机组2 V相电流'], ['a9', 395.4, 'A9 机组2 U相电流'],
   ['a8', 407.4, 'A8 机组1 W相电流'], ['a7', 419.6, 'A7 机组1 V相电流'], ['a6', 431.7, 'A6 机组1 U相电流'], ['a5', 443.9, 'A5 DC110V母线电压'],
   ['a4', 455.9, 'A4 DC110V漏电流'], ['a3', 468.1, 'A3 DC600V干线电流'], ['a2', 479.6, 'A2 II路电压'], ['a1', 492.1, 'A1 I路电压']]
    .forEach(function (it) { addSig(it[0], [[929.0, it[1]], [960.4, it[1]]], '#2dd4bf', R_PLC, it[2], null, 0.95); });
  [505.4, 511.3, 517.5, 523.8].forEach(function (py) {
    addSig('pt100Ok', [[928.9, py], [960.3, py]], '#2dd4bf', R_PLC, 'ST PT100→PLC1', 'PT100_WA', 0.9);
  });
  addSig('plcAlive', [[941.6, 529.5], [960.3, 529.5]], '#38bdf8', R_PLC, 'PLC1 -24V', '-24V', 1.1);
  addSig('plcAlive', [[941.6, 542.3], [960.3, 542.3]], '#ef4444', R_PLC, 'PLC1 +24V', '+24V', 1.1);

  // 5) PLC1 右侧全部输出 (指示灯 547..542, SA1 541..540C, 全 16 路接触器梯形图, 底部反馈 511..500)
  addSig('main113Ok', [[1006.3, 157.2], [1048.3, 157.2]], '#ef4444', R_PLC, '+113 母线110V检测', '+113', 0.95);
  addSig('bus110Ok', [[1006.3, 163.3], [1048.3, 163.3]], '#ef4444', R_PLC, '+142 本车110V检测', '+142', 0.95);
  addSig('bus110Ok', [[1006.1, 169.5], [1048.2, 169.5]], '#ef4444', R_PLC, '+142B', null, 0.95);
  addSig('hw_401', [[1021.9, 145.9], [1021.9, 193.6]], '#ef4444', R_PLC, '401 自动允许母线', null, 0.95);
  addSig('hw_401', [[1006.3, 181.6], [1021.8, 181.6]], '#ef4444', R_PLC, '401→PLC1 COM', null, 0.95);
  addSig('hw_401', [[1006.3, 193.6], [1021.8, 193.6]], '#ef4444', R_PLC, '401→PLC1 COM', null, 0.95);
  [['out_547', 212.2, '547→200 HL5绝缘故障', '#ef4444'], ['out_546', 218.6, '546 HL4故障指示', '#ef4444'], ['out_545', 225.0, '545 HL4运行指示', '#22c55e'],
   ['out_544', 236.9, '544 HL3空调故障', '#ef4444'], ['out_543', 243.0, '543 HL2 II路故障', '#ef4444'], ['out_542', 249.3, '542 HL1 I路故障', '#ef4444'],
   ['out_541', 262.0, '541 SA1-8', '#22c55e'], ['out_541c', 267.7, '541C KM2(II路供电)', '#22c55e'],
   ['out_540', 273.6, '540 SA1-2', '#22c55e'], ['out_540c', 279.8, '540C KM1(I路供电)', '#22c55e']]
    .forEach(function (it) { addSig(it[0], [[1006.3, it[1]], [1048.3, it[1]]], it[3], R_PLC, it[2], null, 1.0); });
  // 梯形图公共母线 401 (左, 红, 接PLC1 COM 14/20/26) 与 -112 (右, 蓝)
  addSig('hw_401', [[1016.0, 306.0], [1016.0, 444.4]], '#ef4444', R_PLC, '401 PLC输出公共线(自动)', null, 1.15);
  addSig('hw_401', [[1006.4, 356.8], [1016.0, 356.8]], '#ef4444', R_PLC, '401→PLC1 COM(26)', null, 1.05);
  addSig('hw_401', [[1006.3, 400.8], [1015.9, 400.8]], '#ef4444', R_PLC, '401→PLC1 COM(20)', null, 1.05);
  addSig('hw_401', [[1006.3, 444.5], [1015.9, 444.5]], '#ef4444', R_PLC, '401→PLC1 COM(14)', null, 1.05);
  addSig('hvacCtrlOk', [[1107.9, 274.7], [1107.9, 445.3]], '#38bdf8', R_PLC, '-112 接触器线圈负母线', '-112', 1.05);
  // 客室电热 I/II 线圈支路 KM8/KM9 (精确在 KA8/KA9 触点处分段)
  addSig('hvacCtrlOk', [[1070.7, 291.8], [1080.5, 291.8]], '#ef4444', R_PLC, '+112→KA8', '+112', 0.95);
  addSig('km8', [[1085.3, 291.8], [1107.8, 291.8]], '#fb923c', R_PLC, 'KM8 客室电热I', 'DR15_OPEN', 1.0);
  addSig('hvacCtrlOk', [[1070.8, 298.9], [1080.6, 298.9]], '#ef4444', R_PLC, '+112→KA9', '+112', 0.95);
  addSig('km9', [[1084.9, 298.9], [1107.8, 298.9]], '#fb923c', R_PLC, 'KM9 客室电热II', 'DR16_OPEN', 1.0);
  // 全 16 条空调接触器梯形图支路
  [['km9', 311.9, '567→KA9 电热II', '#fb923c'], ['km24', 320.3, '566→KM24 冷凝风机24', '#22c55e'],
   ['km22', 327.8, '565→KM22 强风2', '#22c55e'], ['km21', 335.5, '564→KM21 弱风2', '#22c55e'],
   ['km27', 342.7, '487→KM27 制冷2-2', '#22c55e'], ['km26', 349.8, '387→KM26 制冷2-1', '#22c55e'],
   ['km29', 363.9, '45→KM29 制暖2-2', '#fb923c'], ['km28', 371.5, '67→KM28 制暖2-1', '#fb923c'],
   ['km8', 378.5, '557→KA8 电热I', '#fb923c'], ['km14', 386.0, '556→KM14 冷凝风机14', '#22c55e'],
   ['km12', 393.6, '555→KM12 强风1', '#22c55e'], ['km11', 408.5, '554→KM11 弱风1', '#22c55e'],
   ['km17', 415.4, '287→KM17 制冷1-2', '#22c55e'], ['km16', 422.5, '187→KM16 制冷1-1', '#22c55e'],
   ['km19', 430.0, '43→KM19 制暖1-2', '#fb923c'], ['km18', 437.1, '63→KM18 制暖1-1', '#fb923c']]
    .forEach(function (it) { addSig(it[0], [[1006.3, it[1]], [1107.8, it[1]]], it[3], R_PLC, it[2], null, 0.95); });
  // KA11~KA24 故障锁存支路 (精确 PDF 坐标)
  [
    ['ka22Fault', [[1021.7, 315.0], [1021.7, 342.6]], 'KA22 锁存'],
    ['ka22Fault', [[1021.7, 315.0], [1050.1, 315.0]], 'KA22 锁存'],
    ['ka22Fault', [[1053.0, 315.0], [1084.0, 315.0]], 'KA22 锁存'],
    ['ka22Fault', [[1080.2, 315.0], [1080.2, 342.6]], 'KA22 锁存'],
    ['ka22Fault', [[1088.0, 314.6], [1107.8, 314.6]], 'KA22→-112'],
    ['ka21Fault', [[1021.7, 349.8], [1021.7, 353.7]], 'KA21 锁存'],
    ['ka21Fault', [[1021.7, 353.8], [1064.0, 353.8]], 'KA21 锁存'],
    ['ka21Fault', [[1066.9, 353.9], [1084.0, 353.9]], 'KA21 锁存'],
    ['ka21Fault', [[1080.2, 349.8], [1080.2, 353.7]], 'KA21 锁存'],
    ['ka21Fault', [[1088.0, 353.4], [1107.8, 353.4]], 'KA21→-112'],
    ['ka24Fault', [[1021.7, 358.0], [1021.7, 363.8]], 'KA24 锁存'],
    ['ka24Fault', [[1021.7, 358.1], [1047.1, 358.1]], 'KA24 锁存'],
    ['ka24Fault', [[1050.0, 358.0], [1084.1, 358.0]], 'KA24 锁存'],
    ['ka24Fault', [[1080.2, 358.0], [1080.2, 363.7]], 'KA24 锁存'],
    ['ka24Fault', [[1088.0, 358.1], [1107.8, 358.1]], 'KA24→-112'],
    ['ka23Fault', [[1021.7, 371.5], [1021.7, 375.2]], 'KA23 锁存'],
    ['ka23Fault', [[1021.7, 375.2], [1059.8, 375.2]], 'KA23 锁存'],
    ['ka23Fault', [[1062.7, 375.2], [1084.1, 375.2]], 'KA23 锁存'],
    ['ka23Fault', [[1080.2, 371.5], [1080.2, 375.2]], 'KA23 锁存'],
    ['ka23Fault', [[1088.0, 375.2], [1107.8, 375.2]], 'KA23→-112'],
    ['ka12Fault', [[1021.7, 398.1], [1021.7, 415.3]], 'KA12 锁存'],
    ['ka12Fault', [[1021.8, 398.1], [1056.4, 398.1]], 'KA12 锁存'],
    ['ka12Fault', [[1059.1, 398.1], [1084.6, 398.1]], 'KA12 锁存'],
    ['ka12Fault', [[1081.9, 398.1], [1081.9, 415.3]], 'KA12 锁存'],
    ['ka12Fault', [[1088.0, 398.1], [1107.8, 398.1]], 'KA12→-112'],
    ['ka11Fault', [[1024.4, 402.0], [1024.4, 422.5]], 'KA11 锁存'],
    ['ka11Fault', [[1024.5, 402.0], [1040.6, 402.0]], 'KA11 锁存'],
    ['ka11Fault', [[1043.3, 402.0], [1084.5, 402.0]], 'KA11 锁存'],
    ['ka11Fault', [[1080.1, 402.0], [1080.1, 422.5]], 'KA11 锁存'],
    ['ka11Fault', [[1088.0, 402.0], [1107.8, 402.0]], 'KA11→-112'],
    ['ka14Fault', [[1024.4, 430.0], [1024.4, 441.4]], 'KA14 锁存'],
    ['ka14Fault', [[1024.4, 441.5], [1058.4, 441.5]], 'KA14 锁存'],
    ['ka14Fault', [[1061.2, 441.5], [1087.4, 441.5]], 'KA14 锁存'],
    ['ka14Fault', [[1077.8, 429.9], [1077.8, 441.4]], 'KA14 锁存'],
    ['ka14Fault', [[1089.8, 441.5], [1107.8, 441.5]], 'KA14→-112'],
    ['ka13Fault', [[1021.7, 437.1], [1021.7, 445.3]], 'KA13 锁存'],
    ['ka13Fault', [[1021.8, 445.4], [1040.0, 445.4]], 'KA13 锁存'],
    ['ka13Fault', [[1042.8, 445.4], [1084.3, 445.4]], 'KA13 锁存'],
    ['ka13Fault', [[1080.2, 437.1], [1080.2, 445.3]], 'KA13 锁存'],
    ['ka13Fault', [[1088.0, 445.4], [1107.8, 445.4]], 'KA13→-112']
  ].forEach(function (it) { addSig(it[0], it[1], '#ef4444', R_PLC, it[2], null, 0.85); });
  // 底部 12 路运行/故障反馈输入 511..500 (精确在触点处分段 + +24V 垂直公共线)
  addSig('plcAlive', [[1035.1, 451.9], [1035.1, 540.3]], '#ef4444', R_PLC, 'PLC1 +24V 反馈公共线', '+24V', 1.05);
  [
    ['fb_511', 451.9, 1020.1, 1025.0, '511 FR22 2号强风故障', 'FR22_NC'],
    ['fb_510', 458.9, 1020.1, 1025.0, '510 FR12 1号强风故障', 'FR12_NC'],
    ['fb_509', 466.2, 1020.1, 1025.0, '509 FR21 2号弱风故障', 'FR21_NC'],
    ['fb_508', 473.1, 1020.1, 1025.0, '508 FR11 1号弱风故障', 'FR11_NC'],
    ['fb_507', 480.7, 1020.1, 1025.0, '507 KM27 制冷2-2运行', 'KM27_AUX'],
    ['fb_506', 488.0, 1020.0, 1025.5, '506 KM26 制冷2-1运行', 'KM26_AUX'],
    ['fb_505', 495.1, 1019.6, 1024.6, '505 KM17 制冷1-2运行', 'KM17_AUX'],
    ['fb_504', 502.7, 1020.1, 1025.0, '504 KM16 制冷1-1运行', 'KM16_AUX'],
    ['fb_503', 509.6, 1020.1, 1025.0, '503 KM29 制暖2-2运行', 'KM29_AUX'],
    ['fb_502', 516.9, 1020.1, 1025.0, '502 KM28 制暖2-1运行', 'KM28_AUX'],
    ['fb_501', 524.1, 1020.1, 1025.0, '501 KM19 制暖1-2运行', 'KM19_AUX'],
    ['fb_500', 531.7, 1020.1, 1025.5, '500 KM18 制暖1-1运行', 'KM18_AUX']
  ].forEach(function (it) {
    addSig(it[0], [[1006.4, it[1]], [it[2], it[1]]], '#22c55e', R_PLC, it[4], it[5], 0.95);
    addSig('plcAlive', [[it[3], it[1]], [1035.1, it[1]]], '#ef4444', R_PLC, '+24V→' + it[4], null, 0.9);
  });
  addSig('plcAlive', [[1006.3, 538.9], [1020.0, 538.9]], '#38bdf8', R_PLC, 'PLC1 -24V', '-24V', 1.0);

  // 6) HL1~HL6 指示灯箱完整供电干线与支路 (6D，精确 y=453.5) + KM11/12/21/22 并联桥接
  addSig('ctrl111Ok', [[725.2, 453.5], [837.6, 453.5]], '#ef4444', R_C_P, '+111 指示灯总正', '+111', 1.1);
  addSig('ctrl111Ok', [[729.5, 532.2], [835.8, 532.2]], '#38bdf8', R_C_P, '-111 指示灯总负', '-111', 1.1);
  addSig('hl1_green', [[725.2, 453.5], [725.2, 481.0]], '#22c55e', R_C_P, '+125 HL1 I路运行绿灯', null, 1.0);
  addSig('hl1_green', [[725.2, 491.1], [725.2, 518.4]], '#22c55e', R_C_P, '+125 HL1 I路运行绿灯', null, 1.0);
  addSig('hl1_red', [[734.0, 492.2], [734.0, 518.8]], '#ef4444', R_C_P, '542 HL1 I路故障红灯', null, 1.0);
  addSig('hl2_green', [[747.3, 453.5], [747.3, 481.0]], '#22c55e', R_C_P, '+126 HL2 II路运行绿灯', null, 1.0);
  addSig('hl2_green', [[747.3, 491.1], [747.3, 518.1]], '#22c55e', R_C_P, '+126 HL2 II路运行绿灯', null, 1.0);
  addSig('hl2_red', [[755.4, 491.6], [755.4, 518.1]], '#ef4444', R_C_P, '543 HL2 II路故障红灯', null, 1.0);
  addSig('km11', [[761.4, 453.5], [761.4, 470.5]], '#22c55e', R_C_P, 'KM11 弱风1', null, 0.95);
  addSig('km11', [[761.4, 477.4], [761.4, 486.7]], '#22c55e', R_C_P, 'KM11 弱风1', null, 0.95);
  addSig('km12', [[768.5, 453.5], [768.5, 470.5]], '#22c55e', R_C_P, 'KM12 强风1', null, 0.95);
  addSig('km12', [[768.5, 477.4], [768.5, 486.7]], '#22c55e', R_C_P, 'KM12 强风1', null, 0.95);
  addSig('km21', [[775.9, 453.5], [775.9, 470.5]], '#22c55e', R_C_P, 'KM21 弱风2', null, 0.95);
  addSig('km21', [[775.9, 477.4], [775.9, 486.7]], '#22c55e', R_C_P, 'KM21 弱风2', null, 0.95);
  addSig('km22', [[783.0, 453.5], [783.0, 470.5]], '#22c55e', R_C_P, 'KM22 强风2', null, 0.95);
  addSig('km22', [[783.0, 477.4], [783.0, 486.7]], '#22c55e', R_C_P, 'KM22 强风2', null, 0.95);
  addSig('hl3_green', [[761.4, 486.7], [782.9, 486.7]], '#22c55e', R_C_P, 'KM11~22 并联桥接', null, 1.0);
  addSig('hl3_green', [[768.5, 486.7], [768.5, 517.3]], '#22c55e', R_C_P, '+127 HL3 空调运行绿灯', null, 1.0);
  addSig('hl3_red', [[775.5, 501.6], [775.5, 517.5]], '#ef4444', R_C_P, '544 HL3 空调故障红灯', null, 1.0);
  addSig('hl4_green', [[786.4, 496.8], [786.4, 517.3]], '#22c55e', R_C_P, '545 HL4 变换箱运行绿灯', null, 1.0);
  addSig('hl4_red', [[793.4, 501.6], [793.4, 517.5]], '#ef4444', R_C_P, '546 HL4 变换箱故障红灯', null, 1.0);
  addSig('hl5_red', [[806.2, 500.0], [806.2, 515.8]], '#ef4444', R_C_P, '200 HL5 绝缘故障红灯', '200', 1.1);
  addSig('hl6_green', [[817.7, 499.7], [817.7, 518.5]], '#22c55e', R_C_P, '204 HL6 单相逆变运行', null, 1.0);
  addSig('hl6_red', [[824.2, 504.2], [824.2, 518.8]], '#ef4444', R_C_P, '304 HL6 单相逆变故障', null, 1.0);
  [729.5, 751.1, 771.6, 789.5, 805.9, 820.6].forEach(function (hx) {
    addSig('ctrl111Ok', [[hx, 525.7], [hx, 532.1]], '#38bdf8', R_C_P, 'HL -111 负端', '-111', 0.95);
  });

  // 7) PLC2 左侧 6 路模拟量输入 (A83/A82/A19/A18/A2/A1) 与 ±24V
  [['a83', 380.6, 'A83 DC110V正对地电压'], ['a82', 394.7, 'A82 DC110V母线电压'], ['a19', 409.1, 'A19 II路正对地电压'],
   ['a18', 424.8, 'A18 I路正对地电压'], ['a2', 439.2, 'A2 II路电压'], ['a1', 454.4, 'A1 I路电压']]
    .forEach(function (it) { addSig(it[0], [[357.8, it[1]], [396.4, it[1]]], '#2dd4bf', R_PLC, it[2], null, 0.95); });
  addSig('plcAlive', [[373.3, 492.5], [396.4, 492.5]], '#38bdf8', R_PLC, 'PLC2 -24V', '-24V', 1.1);
  addSig('plcAlive', [[373.3, 508.3], [396.4, 508.3]], '#ef4444', R_PLC, 'PLC2 +24V', '+24V', 1.1);

  // 8) SB3 紧急断电按钮回路
  addSig('ctrl111Ok', [[643.1, 201.5], [643.1, 212.4]], '#ef4444', R_C_P, 'SB3 +111', '+111', 1.0);
  addSig('bus111AOk', [[643.1, 217.1], [643.1, 249.7]], '#ef4444', R_C_P, 'SB3→+111A', '+111A', 1.0);
  addSig('ctrl111Ok', [[709.1, 200.0], [709.1, 249.5]], '#38bdf8', R_C_P, 'KM1/KM2 -111', '-111', 1.0);
  addSig('plcAlive', [[649.7, 201.5], [649.7, 212.4]], '#ef4444', R_C_P, 'SB3 +24V', '+24V', 0.95);
  addSig('in_524', [[649.7, 217.1], [649.7, 227.0]], '#ef4444', R_C_P, '524 紧急断电信号', null, 0.95);

  // 9) 照明控制箱 (+113 / SA4 水平档位 / +105 KM5 / +106 KM6 / +107 KM7)
  addSig('main113Ok', [[573.9, 624.1], [573.9, 685.7]], '#ef4444', R_LOAD, '+113 照明控制箱供电', '+113', 1.05);
  addSig('main113Ok', [[573.9, 693.4], [573.9, 726.2]], '#ef4444', R_LOAD, '+113 照明控制箱供电', '+113', 1.05);
  addSig('main113Ok', [[574.0, 715.8], [579.0, 715.8]], '#ef4444', R_LOAD, '+113→SA4(1)', '+113', 0.95);
  addSig('main113Ok', [[574.0, 721.0], [579.0, 721.0]], '#ef4444', R_LOAD, '+113→SA4(3)', '+113', 0.95);
  addSig('main113Ok', [[574.0, 726.2], [579.0, 726.2]], '#ef4444', R_LOAD, '+113→SA4(5)', '+113', 0.95);
  addSig('km5Coil', [[580.1, 715.8], [597.4, 715.8]], '#fb923c', R_LOAD, 'SA4 1-2 (全灯→+105)', null, 0.95);
  addSig('km5Coil', [[598.6, 715.8], [601.2, 715.8]], '#fb923c', R_LOAD, 'SA4→+105 (KM5)', null, 0.95);
  addSig('km6Coil', [[580.1, 721.0], [597.2, 721.0]], '#fb923c', R_LOAD, 'SA4 3-4 (半灯/全灯→+106)', null, 0.95);
  addSig('km6Coil', [[598.6, 721.0], [606.2, 721.0]], '#fb923c', R_LOAD, 'SA4→+106 (KM6)', null, 0.95);
  addSig('sa4_56', [[580.2, 726.3], [597.5, 726.3]], '#fb923c', R_LOAD, 'SA4 5-6 (半灯/全灯)', null, 0.95);
  addSig('km7Coil', [[598.6, 726.3], [611.2, 726.3]], '#fb923c', R_LOAD, 'SA4→+107 (KM7)', null, 0.95);
  addSig('km5Coil', [[601.3, 637.5], [601.3, 650.8]], '#38bdf8', R_LOAD, 'KM5 -111', null, 0.95);
  addSig('km5Coil', [[601.3, 655.6], [601.3, 685.7]], '#fb923c', R_LOAD, '+105 KM5线圈', null, 0.95);
  addSig('km5Coil', [[601.3, 693.4], [601.3, 715.8]], '#fb923c', R_LOAD, '+105 KM5线圈', null, 0.95);
  addSig('km6Coil', [[606.3, 637.5], [606.3, 650.8]], '#38bdf8', R_LOAD, 'KM6 -111', null, 0.95);
  addSig('km6Coil', [[606.3, 655.6], [606.3, 685.7]], '#fb923c', R_LOAD, '+106 KM6线圈', null, 0.95);
  addSig('km6Coil', [[606.3, 693.4], [606.3, 721.0]], '#fb923c', R_LOAD, '+106 KM6线圈', null, 0.95);
  addSig('km7Coil', [[611.3, 637.5], [611.3, 650.8]], '#38bdf8', R_LOAD, 'KM7 -111', null, 0.95);
  addSig('km7Coil', [[611.3, 655.6], [611.3, 685.7]], '#fb923c', R_LOAD, '+107 KM7线圈', null, 0.95);
  addSig('km7Coil', [[611.3, 693.4], [611.3, 726.3]], '#fb923c', R_LOAD, '+107 KM7线圈', null, 0.95);

  // 10) FHQ 铁科院防滑器完整下游树 (压力开关 FK/FD, 排风阀轴1~4, 速度传感器1~4, 制动监测主机)
  addSig('fhqOk', [[691.5, 674.4], [741.5, 674.4]], '#22c55e', R_LOAD, 'FHQ 干线母排(左)', '+115', 1.0);
  addSig('fhqOk', [[744.8, 674.4], [843.7, 674.4]], '#22c55e', R_LOAD, 'FHQ 干线母排(右)', '+115', 1.0);
  addSig('fhqOk', [[743.2, 669.1], [743.2, 723.6]], '#22c55e', R_LOAD, 'FHQ 下行主干', '+115', 0.9);
  [689.0, 693.3].forEach(function (fx) {
    addSig('fhqOk', [[fx, 676.4], [fx, 724.0]], '#22c55e', R_LOAD, '压力开关 FK/FD', '+115', 0.85);
    addSig('fhqOk', [[fx, 729.2], [fx, 743.2]], '#22c55e', R_LOAD, '压力开关 FK/FD', '+115', 0.85);
  });
  [708.9, 713.2, 717.4, 721.7, 726.0, 730.3, 734.6, 738.9, 743.2, 747.5, 751.7, 756.0].forEach(function (vx) {
    if (vx !== 743.2) {
      addSig('fhqOk', [[vx, 676.0], [vx, 723.6]], '#22c55e', R_LOAD, '排风阀轴1~4', '+115', 0.82);
    }
    addSig('fhqOk', [[vx, 729.2], [vx, 743.4]], '#22c55e', R_LOAD, '排风阀轴1~4', '+115', 0.82);
  });
  [762.7, 768.1, 773.6, 779.1, 784.6, 790.1, 795.6, 801.1, 806.6, 812.1, 817.6, 823.1].forEach(function (sx) {
    addSig('fhqOk', [[sx, 676.5], [sx, 723.4]], '#2dd4bf', R_LOAD, '速度传感器1~4', '+115', 0.82);
    addSig('fhqOk', [[sx, 729.2], [sx, 744.5]], '#2dd4bf', R_LOAD, '速度传感器1~4', '+115', 0.82);
  });
  [832.5, 836.7, 841.0, 845.3].forEach(function (bx) {
    addSig('fhqOk', [[bx, 676.0], [bx, 741.6]], '#38bdf8', R_LOAD, '制动监测主机 TEEH/RGEH/RTEH/RREH', '+115', 0.85);
  });

  // 11) Row E 中段: CSK1/CSK2, 声光指示照明, ZWY轴温仪, 轴报记录仪, RT9..RT1
  [324.5, 328.4, 332.4, 335.9, 339.8, 343.8].forEach(function (cx) {
    addSig('toiletDispOk', [[cx, 719.3], [cx, 726.3]], '#fb923c', R_LOAD, 'CSK1/CSK2', '+136', 0.85);
  });
  addSig('zwyOk', [[448.1, 674.4], [522.8, 674.4]], '#22c55e', R_LOAD, 'ZWY 轴温仪母线', '+116', 0.95);
  [446.6, 451.6, 456.9].forEach(function (ax) {
    addSig('zwyOk', [[ax, 675.9], [ax, 684.9]], '#fb923c', R_LOAD, '声光指示照明', '+116', 0.85);
  });
  addSig('zwyOk', [[446.7, 694.5], [446.7, 732.8]], '#fb923c', R_LOAD, '声光指示照明', '+116', 0.85);
  addSig('zwyOk', [[451.6, 694.5], [451.6, 728.2]], '#fb923c', R_LOAD, '声光指示照明', '+116', 0.85);
  addSig('zwyOk', [[456.9, 694.5], [456.9, 726.5]], '#fb923c', R_LOAD, '声光指示照明', '+116', 0.85);
  addSig('zwyOk', [[446.7, 732.8], [456.9, 732.8]], '#fb923c', R_LOAD, '声光指示照明', '+116', 0.85);
  [462.1, 480.5].forEach(function (ax) {
    addSig('axleRecOk', [[ax, 675.6], [ax, 685.8]], '#22c55e', R_LOAD, '轴报记录仪', '+110C', 0.9);
    addSig('axleRecOk', [[ax, 693.5], [ax, 715.4]], '#22c55e', R_LOAD, '轴报记录仪', '+110C', 0.9);
  });
  addSig('ctrl111Ok', [[464.9, 638.2], [464.9, 685.5]], '#38bdf8', R_LOAD, '轴报 -111', '-111', 0.9);
  [485.2, 489.7, 493.7, 498.4, 502.7, 506.9, 511.6, 515.7, 519.9, 524.1].forEach(function (rx) {
    addSig('zwyOk', [[rx, 675.6], [rx, 685.8]], '#2dd4bf', R_LOAD, 'ZWY RT1~RT9', '+116', 0.82);
    if (rx === 485.2) {
      addSig('zwyOk', [[rx, 693.5], [rx, 719.9]], '#2dd4bf', R_LOAD, 'ZWY RT1~RT9', '+116', 0.82);
    } else {
      addSig('zwyOk', [[rx, 693.5], [rx, 710.2]], '#2dd4bf', R_LOAD, 'ZWY RT1~RT9', '+116', 0.82);
      addSig('zwyOk', [[rx, 712.6], [rx, 719.9]], '#2dd4bf', R_LOAD, 'ZWY RT1~RT9', '+116', 0.82);
    }
  });
  addSig('zwyOk', [[485.3, 719.9], [524.1, 719.9]], '#2dd4bf', R_LOAD, 'RT1~RT9 公共线', '+116', 0.85);

  // 12) Row E 右段: Q12 -117A, KM3, Q18, 列车网网线
  addSig('q12OutOk', [[958.8, 629.6], [958.8, 636.2]], '#38bdf8', R_LOAD, 'Q12 -117A', '+117A', 0.95);
  addSig('q12OutOk', [[958.7, 641.2], [958.7, 686.5]], '#38bdf8', R_LOAD, 'Q12 -117A', '+117A', 0.95);
  addSig('q12OutOk', [[958.7, 694.8], [958.7, 709.4]], '#38bdf8', R_LOAD, 'Q12 -117A', '+117A', 0.95);
  addSig('km3AllowOk', [[975.6, 619.4], [975.6, 634.0]], '#fb923c', R_LOAD, 'KM3 -111', '198A', 0.95);
  addSig('km3AllowOk', [[975.6, 639.0], [975.6, 686.8]], '#fb923c', R_LOAD, '198A 供电允许', '198A', 0.95);
  addSig('km3AllowOk', [[975.6, 695.3], [975.6, 710.2]], '#fb923c', R_LOAD, '198A 供电允许', '198A', 0.95);
  addSig('req41Ok', [[996.7, 627.1], [996.7, 637.2]], '#fb923c', R_LOAD, 'Q18 +113', '+141', 0.95);
  addSig('req41Ok', [[996.7, 642.5], [996.7, 686.6]], '#fb923c', R_LOAD, '+141 供电请求', '+141', 0.95);
  addSig('req41Ok', [[996.7, 695.0], [996.7, 709.5]], '#fb923c', R_LOAD, '+141 供电请求', '+141', 0.95);
  // SA3 列车网网线 (问题四: I路/II路切换)
  [
    [1010.4, 645.5, 1080.6, 'trainNet1', '网线I路 LWA'], [1028.3, 648.4, 1081.2, 'trainNet1', '网线I路'],
    [1016.2, 651.2, 1080.6, 'trainNet1', '网线I路 LWB'], [1034.1, 654.1, 1081.2, 'trainNet1', '网线I路'],
    [1047.3, 657.1, 1080.6, 'trainNet2', '网线II路 LWA'], [1065.3, 660.0, 1081.2, 'trainNet2', '网线II路'],
    [1053.1, 663.0, 1080.6, 'trainNet2', '网线II路 LWB'], [1070.9, 665.8, 1081.1, 'trainNet2', '网线II路']
  ].forEach(function (tn) {
    addSig(tn[3], [[tn[0], tn[1]], [tn[2], tn[1]]], '#38bdf8', R_LOAD, tn[4], null, 0.9);
    addSig(tn[3], [[tn[0], tn[1]], [tn[0], 685.4]], '#38bdf8', R_LOAD, tn[4], null, 0.85);
    addSig(tn[3], [[tn[0], 696.0], [tn[0], 710.3]], '#38bdf8', R_LOAD, tn[4], null, 0.85);
  });
  addSig('trainNet1', [[1081.9, 645.5], [1101.1, 645.5]], '#38bdf8', R_LOAD, 'SA3 I路 1-2 (LWA)', null, 0.95);
  addSig('trainNet1', [[1081.9, 651.2], [1100.9, 651.2]], '#38bdf8', R_LOAD, 'SA3 I路 3-4 (LWB)', null, 0.95);
  addSig('trainNet2', [[1081.9, 657.1], [1101.1, 657.1]], '#38bdf8', R_LOAD, 'SA3 II路 5-6 (LWA)', null, 0.95);
  addSig('trainNet2', [[1102.5, 657.0], [1106.3, 657.0]], '#38bdf8', R_LOAD, 'SA3 II路→LWA', null, 0.95);
  addSig('trainNet2', [[1106.3, 645.5], [1106.3, 657.0]], '#38bdf8', R_LOAD, 'SA3 II路→LWA', null, 0.95);
  addSig('trainNet2', [[1081.9, 663.0], [1101.1, 663.0]], '#38bdf8', R_LOAD, 'SA3 II路 7-8 (LWB)', null, 0.95);
  addSig('trainNet2', [[1102.4, 662.8], [1110.1, 662.8]], '#38bdf8', R_LOAD, 'SA3 II路→LWB', null, 0.95);
  addSig('trainNet2', [[1110.2, 651.2], [1110.2, 662.7]], '#38bdf8', R_LOAD, 'SA3 II路→LWB', null, 0.95);
  addSig('trainNetOk', [[1102.5, 645.5], [1117.8, 645.5]], '#38bdf8', R_LOAD, 'DL代理节点 LWA', null, 1.0);
  addSig('trainNetOk', [[1102.4, 651.2], [1117.7, 651.2]], '#38bdf8', R_LOAD, 'DL代理节点 LWB', null, 1.0);

  // 13) 左侧 NBQ1/NBQ2/CDQ/1~ 信号与继电器回路
  [['ka15On', 195.6, '201 逆变1正常', '#22c55e'], ['ka25On', 201.2, '301 逆变1故障', '#ef4444'], ['ka18On', 208.0, '211 逆变减载', '#f59e0b']].forEach(function (it) {
    addSig(it[0], [[121.4, it[1]], [221.5, it[1]]], it[3], ['overview', 'dc600', 'ac380'], it[2], null, 0.9);
    addSig(it[0], [[224.4, it[1]], [238.2, it[1]]], '#38bdf8', ['overview', 'dc600', 'ac380'], it[2] + ' -111', null, 0.85);
  });
  [['ka16On', 273.0, '203 逆变2正常', '#22c55e'], ['ka26On', 277.9, '303 逆变2故障', '#ef4444']].forEach(function (it) {
    addSig(it[0], [[121.4, it[1]], [199.3, it[1]]], it[3], ['overview', 'dc600', 'ac380'], it[2], null, 0.9);
    addSig(it[0], [[208.4, it[1]], [222.0, it[1]]], it[3], ['overview', 'dc600', 'ac380'], it[2], null, 0.9);
    addSig(it[0], [[224.9, it[1]], [238.7, it[1]]], '#38bdf8', ['overview', 'dc600', 'ac380'], it[2] + ' -111', null, 0.85);
  });
  [['cdqOk', 342.3, '+130 充电机控制', '#ef4444'], ['cdqOk', 346.5, '-111 充电机负', '#38bdf8'],
   ['trainNetOk', 351.0, 'LW1A 网关通信', '#38bdf8'], ['trainNetOk', 355.2, 'LW1B 网关通信', '#38bdf8'],
   ['cdqOk', 360.0, 'TE 屏蔽地', '#2dd4bf']].forEach(function (it) {
    var x0 = it[1] >= 351.0 && it[1] <= 355.2 ? 169.9 : (it[1] === 360.0 ? 190.4 : 175.9);
    addSig(it[0], [[x0, it[1]], [222.1, it[1]]], it[3], ['overview', 'dc600', 'ac_neutral'], it[2], null, 0.9);
  });
  [['ka17On', 369.3, '202 充电机正常', '#22c55e'], ['ka27On', 375.5, '302 充电机故障', '#ef4444']].forEach(function (it) {
    addSig(it[0], [[175.8, it[1]], [199.3, it[1]]], it[3], ['overview', 'dc600', 'ac_neutral'], it[2], null, 0.9);
    addSig(it[0], [[208.3, it[1]], [235.1, it[1]]], it[3], ['overview', 'dc600', 'ac_neutral'], it[2], null, 0.9);
    addSig(it[0], [[238.0, it[1]], [248.0, it[1]]], '#38bdf8', ['overview', 'dc600', 'ac_neutral'], it[2] + ' -111', null, 0.85);
  });
  addSig('km4On', [[161.6, 382.2], [199.3, 382.2]], '#22c55e', ['overview', 'dc600', 'ac_neutral'], '311 电池欠压保护', null, 0.9);
  addSig('km4On', [[206.9, 382.2], [219.1, 382.2]], '#22c55e', ['overview', 'dc600', 'ac_neutral'], '311 电池欠压保护', null, 0.9);
  addSig('km4On', [[226.0, 382.2], [235.1, 382.2]], '#22c55e', ['overview', 'dc600', 'ac_neutral'], '311A→KM4', null, 0.9);
  addSig('km4On', [[238.0, 382.2], [248.0, 382.2]], '#38bdf8', ['overview', 'dc600', 'ac_neutral'], 'KM4 -111', null, 0.85);
  [['inv1Norm', 403.2, '204 单逆正常', '#22c55e'], ['inv1Fault', 407.0, '304 单逆故障', '#ef4444'],
   ['inv1Norm', 410.6, '+140 单逆供电', '#ef4444'], ['inv1Norm', 414.4, '-140 单逆负', '#38bdf8']].forEach(function (it) {
    addSig(it[0], [[177.6, it[1]], [221.0, it[1]]], it[3], ['overview', 'ac_neutral'], it[2], null, 0.9);
  });

  // 14) 右侧 HMI / 网关 / 适配器通信与供电连线 (plcAlive)
  addSig('plcAlive', [[1032.4, 110.4], [1056.6, 110.4]], '#38bdf8', R_PLC, 'PORT(PLC) RS-232', null, 0.9);
  addSig('plcAlive', [[1054.5, 117.1], [1071.0, 117.1]], '#38bdf8', R_PLC, 'PORT B↔PORT(PLC)', null, 0.9);
  addSig('plcAlive', [[1054.5, 121.7], [1071.0, 121.7]], '#38bdf8', R_PLC, 'PORT B↔PORT(PLC)', null, 0.9);
  addSig('plcAlive', [[1088.5, 117.1], [1104.7, 117.1]], '#38bdf8', R_PLC, 'PORT B↔PORT(PLC)', null, 0.9);
  addSig('plcAlive', [[1088.5, 121.7], [1104.6, 121.7]], '#38bdf8', R_PLC, 'PORT B↔PORT(PLC)', null, 0.9);
  addSig('plcAlive', [[1102.0, 113.7], [1125.6, 113.7]], '#38bdf8', R_PLC, 'PORT B↔PORT(PLC)', null, 0.9);
  // SPT 触摸屏1 ±24V & PORT B
  addSig('plcAlive', [[1082.3, 482.9], [1082.3, 493.9]], '#ef4444', R_PLC, 'SPT +24V', '+24V', 0.95);
  addSig('plcAlive', [[1089.9, 482.9], [1089.9, 493.9]], '#38bdf8', R_PLC, 'SPT -24V', '-24V', 0.95);
  [1105.7, 1107.6, 1109.7].forEach(function (px) {
    addSig('plcAlive', [[px, 482.6], [px, 492.6]], '#2dd4bf', R_PLC, 'SPT PORT B', null, 0.85);
  });
  // XTOPMQ 触摸屏2 ±24V & COM2
  addSig('plcAlive', [[1072.0, 535.4], [1072.0, 551.6]], '#ef4444', R_PLC, 'XTOPMQ +24V', '+24V', 0.95);
  addSig('plcAlive', [[1083.2, 535.4], [1083.2, 551.6]], '#38bdf8', R_PLC, 'XTOPMQ -24V', '-24V', 0.95);
  [1106.5, 1109.4, 1112.5].forEach(function (px) {
    addSig('plcAlive', [[px, 535.0], [px, 549.8]], '#2dd4bf', R_PLC, 'XTOPMQ COM2', null, 0.85);
  });
  // WG1 ↔ SPQ1 ↔ PLC1
  addSig('trainNetOk', [[898.2, 564.5], [920.1, 564.5]], '#38bdf8', R_PLC, 'WG1 LW1A', null, 0.9);
  addSig('trainNetOk', [[898.2, 570.1], [920.1, 570.1]], '#38bdf8', R_PLC, 'WG1 LW1B', null, 0.9);
  [563.3, 567.7, 571.8].forEach(function (py) {
    addSig('plcAlive', [[934.9, py], [970.2, py]], '#2dd4bf', R_PLC, 'WG1↔SPQ1 RS-232C', null, 0.9);
  });
  addSig('plcAlive', [[980.5, 539.3], [980.5, 560.9]], '#2dd4bf', R_PLC, 'PLC1↔SPQ1', null, 0.9);
  addSig('plcAlive', [[984.7, 539.3], [984.7, 560.9]], '#2dd4bf', R_PLC, 'PLC1↔SPQ1', null, 0.9);
  // WG9 ↔ SPQ2 (PLC2 底部)
  [524.7, 530.1, 535.0].forEach(function (py) {
    addSig('plcAlive', [[364.8, py], [408.8, py]], '#2dd4bf', R_PLC, 'WG9↔SPQ2 RS-232', null, 0.9);
  });
  addSig('plcAlive', [[421.6, 504.6], [421.6, 521.9]], '#2dd4bf', ['overview', 'dc24', 'ac380'], 'PLC2↔SPQ2 RS-232', null, 0.95);
  addSig('plcAlive', [[426.5, 504.6], [426.5, 521.9]], '#2dd4bf', ['overview', 'dc24', 'ac380'], 'PLC2↔SPQ2 RS-232', null, 0.95);

  // 15) KA4 / KA3 左侧垂直母线与分支馈线 (400 仅试验冷 / 404 仅试验暖 / 405 / 406)
  [[[790.0, 75.2], [790.0, 94.0]], [[790.0, 81.9], [795.0, 81.9]], [[790.0, 87.9], [795.0, 87.9]], [[790.0, 94.0], [795.0, 94.0]]].forEach(function (pts) {
    addSig('hw_400', pts, '#f59e0b', R_C_P, '400 试验冷强风/冷凝母线', null, 1.0);
  });
  [[[790.0, 145.5], [790.0, 151.9]], [[790.0, 152.0], [795.0, 152.0]]].forEach(function (pts) {
    addSig('hw_404', pts, '#fb923c', R_C_P, '404 试验暖弱风母线', null, 1.0);
  });
  [[[785.2, 100.6], [785.2, 160.2]], [[785.2, 100.6], [795.0, 100.6]], [[790.0, 100.6], [790.0, 106.8]], [[790.0, 106.9], [795.0, 106.9]],
   [[790.1, 160.3], [790.1, 173.4]], [[790.1, 166.8], [795.0, 166.8]], [[790.1, 173.4], [795.0, 173.4]]].forEach(function (pts) {
    addSig('q41On', pts, '#f59e0b', R_C_P, '405 试验半工况1', null, 1.0);
  });
  [[[778.7, 114.1], [778.7, 180.8]], [[778.7, 114.1], [794.7, 114.1]], [[790.0, 114.1], [790.0, 120.9]], [[790.0, 121.0], [795.0, 121.0]],
   [[790.1, 180.9], [790.1, 195.4]], [[790.1, 188.7], [795.0, 188.7]], [[790.1, 195.5], [795.0, 195.5]]].forEach(function (pts) {
    addSig('q42On', pts, '#f59e0b', R_C_P, '406 试验半工况2', null, 1.0);
  });

  // 16) JK6 & JK7 三相电流传感器 + JK9/JK10/FU20~23 电压传感器引线 (全部点击直达对应传感器/保险故障!)
  var R_380_12 = ['overview', 'ac380', 'dc12'];
  addSig('dc12Ok', [[522.5, 201.7], [526.5, 201.7]], '#f472b6', R_380_12, 'JK6 +12V', 'JK6_FAULT', 0.9, true);
  addSig('dc12Ok', [[522.5, 208.4], [526.5, 208.4]], '#a78bfa', R_380_12, 'JK6 -12V', 'JK6_FAULT', 0.9, true);
  [['a6', 197.6, 'A6'], ['dc12Ok', 200.8, 'AGND'], ['a7', 203.8, 'A7'], ['dc12Ok', 206.8, 'AGND'], ['a8', 209.7, 'A8'], ['dc12Ok', 212.7, 'AGND']].forEach(function (it) {
    addSig(it[0], [[534.8, it[1]], [538.9, it[1]]], it[0] === 'dc12Ok' ? '#38bdf8' : '#2dd4bf', R_380_12, 'JK6 ' + it[2], 'JK6_FAULT', 0.85, true);
  });
  addSig('dc12Ok', [[571.8, 341.9], [575.8, 341.9]], '#f472b6', R_380_12, 'JK7 +12V', 'JK7_FAULT', 0.9, true);
  addSig('dc12Ok', [[571.8, 348.6], [575.8, 348.6]], '#a78bfa', R_380_12, 'JK7 -12V', 'JK7_FAULT', 0.9, true);
  [['a9', 337.8, 'A9'], ['dc12Ok', 340.9, 'AGND'], ['a10', 344.1, 'A10'], ['dc12Ok', 347.0, 'AGND'], ['a11', 349.9, 'A11'], ['dc12Ok', 352.9, 'AGND']].forEach(function (it) {
    addSig(it[0], [[584.1, it[1]], [588.2, it[1]]], it[0] === 'dc12Ok' ? '#38bdf8' : '#2dd4bf', R_380_12, 'JK7 ' + it[2], 'JK7_FAULT', 0.85, true);
  });
  // JK9 (逆变器1 U1A/V1/W1A + ±12V + A13/A14/AGND)
  addSig('fu20Ok', [[208.0, 177.6], [284.0, 177.6]], '#facc15', R_380_12, 'U1A (FU20→JK9)', 'FU20_FUSE', 0.9, true);
  addSig('nbq1Ok', [[208.0, 183.4], [280.6, 183.4]], '#22c55e', R_380_12, 'V1 (→JK9)', 'JK9_FAULT', 0.9, true);
  addSig('fu21Ok', [[208.0, 188.8], [277.6, 188.8]], '#f87171', R_380_12, 'W1A (FU21→JK9)', 'FU21_FUSE', 0.9, true);
  addSig('fu20Ok', [[284.0, 177.6], [284.0, 196.0]], '#facc15', R_380_12, 'JK9 U1A', 'JK9_FAULT', 0.85, true);
  addSig('nbq1Ok', [[280.6, 183.4], [280.6, 196.0]], '#22c55e', R_380_12, 'JK9 V1', 'JK9_FAULT', 0.85, true);
  addSig('fu21Ok', [[277.6, 188.8], [277.6, 196.0]], '#f87171', R_380_12, 'JK9 W1A', 'JK9_FAULT', 0.85, true);
  addSig('dc12Ok', [[271.7, 200.9], [276.0, 200.9]], '#f472b6', R_380_12, 'JK9 +12V', 'JK9_FAULT', 0.85, true);
  addSig('dc12Ok', [[271.7, 206.2], [276.0, 206.2]], '#a78bfa', R_380_12, 'JK9 -12V', 'JK9_FAULT', 0.85, true);
  addSig('dc12Ok', [[286.0, 197.2], [290.2, 197.2]], '#38bdf8', R_380_12, 'JK9 AGND', 'JK9_FAULT', 0.85, true);
  addSig('a14', [[286.0, 201.0], [290.0, 201.0]], '#2dd4bf', R_380_12, 'JK9 A14', 'JK9_FAULT', 0.85, true);
  addSig('a13', [[286.0, 204.8], [289.8, 204.8]], '#2dd4bf', R_380_12, 'JK9 A13', 'JK9_FAULT', 0.85, true);
  // JK10 (逆变器2 U2A/V2/W2A + ±12V + A15/A16/AGND)
  addSig('fu22Ok', [[208.0, 248.2], [272.6, 248.2]], '#facc15', R_380_12, 'U2A (FU22→JK10)', 'FU22_FUSE', 0.9, true);
  addSig('nbq2Ok', [[208.0, 254.0], [275.4, 254.0]], '#22c55e', R_380_12, 'V2 (→JK10)', 'JK10_FAULT', 0.9, true);
  addSig('fu23Ok', [[208.0, 259.6], [278.2, 259.6]], '#f87171', R_380_12, 'W2A (FU23→JK10)', 'FU23_FUSE', 0.9, true);
  addSig('fu22Ok', [[272.6, 242.4], [272.6, 248.2]], '#facc15', R_380_12, 'JK10 U2A', 'JK10_FAULT', 0.85, true);
  addSig('nbq2Ok', [[275.4, 242.4], [275.4, 254.0]], '#22c55e', R_380_12, 'JK10 V2', 'JK10_FAULT', 0.85, true);
  addSig('fu23Ok', [[278.2, 242.4], [278.2, 259.6]], '#f87171', R_380_12, 'JK10 W2A', 'JK10_FAULT', 0.85, true);
  addSig('dc12Ok', [[266.3, 233.8], [270.6, 233.8]], '#f472b6', R_380_12, 'JK10 +12V', 'JK10_FAULT', 0.85, true);
  addSig('dc12Ok', [[266.3, 239.1], [270.6, 239.1]], '#a78bfa', R_380_12, 'JK10 -12V', 'JK10_FAULT', 0.85, true);
  addSig('dc12Ok', [[280.6, 231.0], [285.0, 231.0]], '#38bdf8', R_380_12, 'JK10 AGND', 'JK10_FAULT', 0.85, true);
  addSig('a16', [[280.6, 234.4], [285.0, 234.4]], '#2dd4bf', R_380_12, 'JK10 A16', 'JK10_FAULT', 0.85, true);
  addSig('a15', [[280.6, 237.8], [284.6, 237.8]], '#2dd4bf', R_380_12, 'JK10 A15', 'JK10_FAULT', 0.85, true);

  // 17) 顶部 DC600V 补充线: -600 / KM2 汇流 / JK11·12 PE / JYJC AGND1 / JK3 / KA15~18 -111
  addSig('dc600BusOk', [[416.2, 81.2], [454.0, 81.2]], '#38bdf8', R_600, '-600 母线', '-600', 1.45);
  addSig('km2On', [[358.8, 113.1], [366.1, 113.1]], '#ef4444', R_600, '+600 KM2→母线', null, 1.25);
  addSig('km2On', [[358.8, 120.3], [373.3, 120.3]], '#38bdf8', R_600, '-600 KM2→母线', null, 1.25);
  addSig('l1InOk', [[321.9, 71.9], [336.9, 71.9]], '#38bdf8', R_12, 'JK11 PE', null, 0.9);
  addSig('l2InOk', [[322.0, 128.0], [337.0, 128.0]], '#38bdf8', R_12, 'JK12 PE', null, 0.9);
  addSig('main113Ok', [[421.7, 115.0], [429.6, 115.0]], '#a78bfa', R_JYJC, 'JYJC AGND1', null, 0.95);
  addSig('a3', [[442.4, 142.7], [448.5, 142.7]], '#2dd4bf', R_12, 'JK3 A3', 'JK3_FAULT', 0.9);
  addSig('dc12Ok', [[442.4, 149.2], [448.5, 149.2]], '#38bdf8', R_12, 'JK3 AGND', 'JK3_FAULT', 0.9, true);
  addSig('dc12Ok', [[428.9, 142.9], [434.5, 142.9]], '#f472b6', R_12, 'JK3 +12V', 'JK3_FAULT', 0.85, true);
  addSig('dc12Ok', [[428.9, 149.4], [434.5, 149.4]], '#a78bfa', R_12, 'JK3 -12V', 'JK3_FAULT', 0.85, true);
  addSig('ctrl111Ok', [[238.3, 195.6], [238.3, 214.4]], '#38bdf8', ['overview', 'dc600', 'ac380'], 'KA15/25/18 -111', '-111', 0.9);

  // 18) SA1 +190 竖向连线与 4A (Q18/VD1/SB2) 供电请求回路
  addSig('jyjc190Ok', [[478.8, 113.7], [478.8, 129.1]], '#f59e0b', R_CTRL, '+190→SA1(5/9)', null, 1.0);
  addSig('jyjc190Ok', [[478.9, 113.7], [493.7, 113.7]], '#f59e0b', R_CTRL, '+190→SA1(5)', null, 1.0);
  addSig('main113Ok', [[467.9, 148.2], [481.8, 148.2]], '#ef4444', R_CTRL, '+113→Q18', '+113', 1.1);
  addSig('req41Ok', [[508.4, 148.2], [527.9, 148.2]], '#fb923c', R_CTRL, '+141→SB2', '+141', 1.15);
  addSig('sb2Active', [[531.4, 148.2], [545.8, 148.2]], '#22c55e', R_CTRL, 'SB2→干线41', null, 1.2);
  addSig('req41Ok', [[516.1, 148.2], [516.1, 160.6]], '#fb923c', R_CTRL, 'VD1→干线41', 'VD1_DIODE', 1.05);
  addSig('km3AllowOk', [[540.2, 148.2], [540.2, 162.5]], '#22c55e', R_CTRL, '198→VD0→KM3', 'VD0_DIODE', 1.05);

  // 18b) KA10/KA20/KM3 线圈 -111 公共回流与 Q4 进线桩
  addSig('ctrl111Ok', [[596.1, 72.6], [596.1, 148.2]], '#38bdf8', R_CTRL, 'KA10/KA20/KM3 -111公共回流', '-111', 1.0);
  addSig('ka10On', [[590.4, 97.8], [596.1, 97.8]], '#38bdf8', R_CTRL, 'KA10 -111', '-111', 0.95);
  addSig('ka20On', [[590.4, 121.1], [596.1, 121.1]], '#38bdf8', R_CTRL, 'KA20 -111', '-111', 0.95);
  addSig('km3On', [[590.3, 148.2], [596.1, 148.2]], '#38bdf8', R_CTRL, 'KM3 -111', '-111', 0.95);
  addSig('ctrl111Ok', [[624.0, 75.0], [636.2, 75.0]], '#ef4444', R_C_P, '+111→Q4(正)', '+111', 1.15);
  addSig('ctrl111Ok', [[624.0, 99.3], [636.2, 99.3]], '#38bdf8', R_C_P, '-111→Q4(负)', '-111', 1.15);

  // 19) Row E 左侧 JK13 / TLMK / FU10 / FU41 / FU9 回路
  addSig('main113Ok', [[158.4, 644.3], [183.8, 644.3]], '#ef4444', R_LOAD, '+113→FU41', '+113', 1.3);
  addSig('main113Ok', [[228.3, 632.0], [237.3, 632.0]], '#ef4444', R_LOAD, '+113→Q19', '+113', 1.3);
  addSig('main113Ok', [[244.7, 632.0], [244.7, 644.2]], '#ef4444', R_LOAD, '+113→Q19', '+113', 1.2);
  addSig('ctrl111Ok', [[130.2, 650.5], [151.0, 650.5]], '#38bdf8', R_LOAD, '-111→JK13', '-111', 1.1);
  addSig('ctrl111Ok', [[158.4, 650.5], [180.8, 650.5]], '#38bdf8', R_LOAD, 'JK13→-111', '-111', 1.1);
  [624.5, 630.9, 637.6, 650.5].forEach(function (jy) {
    addSig('bus110Ok', [[150.9, jy], [161.5, jy]], '#22c55e', R_LOAD, 'JK13 穿心母线', 'JK13_FAULT', 0.9);
  });
  addSig('ctrl111Ok', [[130.1, 650.5], [130.1, 670.9]], '#38bdf8', R_LOAD, '-111→JK13', '-111', 1.1);
  addSig('ctrl111Ok', [[179.3, 650.1], [179.3, 674.7]], '#38bdf8', R_LOAD, '-111 汇流', '-111', 1.1);
  [151.6, 154.6, 157.8, 160.9].forEach(function (tx) {
    addSig('tlmkOk', [[tx, 655.7], [tx, 667.3]], '#2dd4bf', R_LOAD, 'JK13→TLMK', 'TLMK_FAULT', 0.85, true);
  });
  addSig('dc12Ok', [[134.7, 669.3], [145.5, 669.3]], '#f472b6', R_LOAD, 'TLMK +12V', '+12V', 0.9, true);
  addSig('dc12Ok', [[134.7, 679.5], [145.5, 679.5]], '#a78bfa', R_LOAD, 'TLMK -12V', '-12V', 0.9, true);
  addSig('a4', [[166.3, 669.4], [173.0, 669.4]], '#2dd4bf', R_LOAD, 'TLMK A4', 'TLMK_FAULT', 0.9);
  addSig('dc12Ok', [[166.3, 679.4], [173.0, 679.4]], '#38bdf8', R_LOAD, 'TLMK AGND', 'AGND', 0.9, true);
  addSig('fu10Ok', [[186.5, 618.9], [186.5, 635.7]], '#ef4444', R_LOAD, 'FU10→JK5', 'FU10_FUSE', 1.0);
  addSig('fu10Ok', [[186.5, 641.1], [186.5, 650.4]], '#38bdf8', R_LOAD, 'JK5 -111', 'FU10_FUSE', 0.95);
  addSig('fu41Ok', [[198.5, 644.3], [198.5, 658.4]], '#ef4444', R_LOAD, 'FU41→JK14', 'FU41_FUSE', 1.0);
  addSig('fu41Ok', [[198.5, 664.0], [198.5, 667.2]], '#38bdf8', R_LOAD, 'JK14 PE', 'FU41_FUSE', 0.95);
  addSig('fu9Ok', [[228.7, 624.2], [228.7, 661.1]], '#ef4444', R_LOAD, 'FU9→JK4', 'FU9_FUSE', 1.0);
  // JK5 / JK14 / JK4 ±12V 与输出信号线 (点击直达对应传感器故障弹窗)
  [['JK5_FAULT', 178.5, 181.7, 637.2, 640.0, 191.2, 194.3, 636.9, 640.2, 'a5', 'JK5'],
   ['JK14_FAULT', 190.1, 193.2, 659.8, 662.8, 203.2, 206.2, 659.4, 662.7, 'a83', 'JK14'],
   ['JK4_FAULT', 220.8, 223.7, 662.5, 665.3, 233.3, 236.2, 662.0, 665.4, 'a82', 'JK4']].forEach(function (j) {
    addSig('dc12Ok', [[j[1], j[3]], [j[2], j[3]]], '#f472b6', R_LOAD, j[10] + ' +12V', j[0], 0.85, true);
    addSig('dc12Ok', [[j[1], j[4]], [j[2], j[4]]], '#a78bfa', R_LOAD, j[10] + ' -12V', j[0], 0.85, true);
    addSig(j[9], [[j[5], j[7]], [j[6], j[7]]], '#2dd4bf', R_LOAD, j[10] + ' ' + j[9].toUpperCase(), j[0], 0.85, true);
    addSig('dc12Ok', [[j[5], j[8]], [j[6], j[8]]], '#38bdf8', R_LOAD, j[10] + ' AGND', j[0], 0.85, true);
  });

  // 20) 左侧蓄电池组 & 一位端/二位端母线
  var R_BATT = ['overview', 'dc600', 'ac_neutral'];
  [[[50.5, 327.7], [72.5, 327.7]], [[50.5, 327.7], [50.5, 374.8]], [[50.5, 374.9], [99.9, 374.9]],
   [[55.7, 347.2], [72.5, 347.2]], [[55.7, 347.2], [55.7, 360.0]], [[55.7, 360.0], [99.9, 360.0]],
   [[60.2, 367.1], [99.9, 367.1]], [[76.9, 338.1], [96.4, 338.1]], [[76.9, 342.4], [96.4, 342.4]], [[76.9, 346.6], [96.4, 346.6]]].forEach(function (pts) {
    addSig('battOk', pts, '#ef4444', R_BATT, '蓄电池/DC110V母线', '+110', 1.0);
  });

  // ==================== 图上可直接点击切换的旋转开关 (SA1 / SA2 / SA3 / SA4 + 精确原图触点黑点!) ====================
  var ROTARY_SWITCHES = [
    {
      id: 'SA1', sigKey: 'sa1_pos', regions: ['overview', 'dc110_ctrl'],
      positions: [
        { val: 'auto', label: '自动 (45°L)', x: 499.1, y0: 94.0, y1: 133.0, w: 6.2, dots: [[499.1, 105.9], [499.1, 113.5], [499.1, 129.2]] },
        { val: 'stop1', label: '停止 (0°)', x: 506.3, y0: 94.0, y1: 133.0, w: 6.2, dots: [] },
        { val: 'test1', label: '试验I路 (45°R)', x: 513.4, y0: 94.0, y1: 133.0, w: 6.2, dots: [[513.4, 97.9]] },
        { val: 'stop2', label: '停止 (90°)', x: 520.8, y0: 94.0, y1: 133.0, w: 6.2, dots: [] },
        { val: 'test2', label: '试验II路 (135°)', x: 528.4, y0: 94.0, y1: 133.0, w: 6.2, dots: [[527.9, 121.2]] }
      ]
    },
    {
      id: 'SA1_TABLE', actionId: 'sa1', sigKey: 'sa1_pos', regions: ['overview', 'dc110_ctrl', 'dc24', 'ac380'],
      positions: [
        { val: 'auto', label: '自动 (3-4, 5-6, 9-10)', x: 494.8, y0: 487.3, y1: 539.9, w: 7.6, dots: [[494.8, 511.8], [494.8, 519.8], [494.8, 535.9]] },
        { val: 'stop1', label: '停止 (0°)', x: 502.6, y0: 487.3, y1: 539.9, w: 7.6, dots: [] },
        { val: 'test1', label: '试验I路 (1-2)', x: 510.4, y0: 487.3, y1: 539.9, w: 7.6, dots: [[510.4, 503.8]] },
        { val: 'stop2', label: '停止 (90°)', x: 518.2, y0: 487.3, y1: 539.9, w: 7.6, dots: [] },
        { val: 'test2', label: '试验II路 (7-8)', x: 526.4, y0: 487.3, y1: 539.9, w: 8.2, dots: [[526.4, 527.9]] }
      ]
    },
    {
      id: 'SA2', sigKey: 'sa2_pos', regions: ['overview', 'dc110_ctrl', 'dc24'],
      positions: [
        { val: 'test_heat', label: '试验暖 (-45°)', x: 694.9, y0: 72.0, y1: 119.0, w: 9.0, dots: [[694.9, 96.4], [694.8, 108.5]] },
        { val: 'stop', label: '停止 (0°)', x: 705.4, y0: 72.0, y1: 119.0, w: 9.0, dots: [] },
        { val: 'auto', label: '自动 (+45°)', x: 715.7, y0: 72.0, y1: 119.0, w: 9.0, dots: [[715.7, 82.4], [716.0, 88.6]] },
        { val: 'test_cool', label: '试验冷 (+90°)', x: 725.8, y0: 72.0, y1: 119.0, w: 9.0, dots: [[725.7, 75.1], [725.4, 102.7]] }
      ]
    },
    {
      id: 'SA2_TABLE', actionId: 'sa2', sigKey: 'sa2_pos', regions: ['overview', 'dc110_ctrl', 'dc24', 'ac380'],
      positions: [
        { val: 'test_heat', label: '试验暖 (7-8, 11-12)', x: 554.0, y0: 488.5, y1: 537.0, w: 8.5, dots: [[554.0, 520.9], [554.0, 533.8]] },
        { val: 'stop', label: '停止 (0°)', x: 562.8, y0: 488.5, y1: 537.0, w: 8.5, dots: [] },
        { val: 'auto', label: '自动 (3-4, 5-6)', x: 571.5, y0: 488.5, y1: 537.0, w: 8.5, dots: [[571.5, 508.1], [571.5, 514.5]] },
        { val: 'test_cool', label: '试验冷 (1-2, 9-10)', x: 580.2, y0: 488.5, y1: 537.0, w: 8.5, dots: [[580.2, 501.6], [580.2, 527.4]] }
      ]
    },
    {
      id: 'SA3', sigKey: 'sa3_pos', regions: ['overview', 'dc110_load'],
      positions: [
        { val: 'line1', label: '网线 I路 (1-2, 3-4)', x: 1086.9, y0: 642.7, y1: 667.7, w: 8.4, dots: [[1086.9, 645.5], [1086.9, 651.2]] },
        { val: 'line2', label: '网线 II路 (5-6, 7-8)', x: 1097.4, y0: 642.7, y1: 667.7, w: 8.4, dots: [[1097.4, 657.1], [1097.4, 663.0]] }
      ]
    },
    {
      id: 'SA3_TABLE', actionId: 'sa3', sigKey: 'sa3_pos', regions: ['overview', 'dc110_ctrl', 'dc24', 'ac380'],
      positions: [
        { val: 'line1', label: '网线 I路 (1-2, 3-4)', x: 503.7, y0: 543.0, y1: 587.6, w: 10.6, dots: [[503.7, 559.5], [503.7, 567.5]] },
        { val: 'line2', label: '网线 II路 (5-6, 7-8)', x: 514.6, y0: 543.0, y1: 587.6, w: 10.6, dots: [[514.6, 575.5], [514.6, 583.5]] }
      ]
    },
    {
      id: 'SA4', sigKey: 'sa4_pos', regions: ['overview', 'dc110_load'],
      positions: [
        { val: 'off', label: '停止 (0°)', x: 584.6, y0: 713.3, y1: 728.9, w: 4.5, dots: [] },
        { val: 'half', label: '半灯 (45°: 3-4, 5-6)', x: 589.3, y0: 713.3, y1: 728.9, w: 4.5, dots: [[589.3, 721.0], [589.3, 726.3]] },
        { val: 'full', label: '全灯 (90°: 1-2, 3-4, 5-6)', x: 594.1, y0: 713.3, y1: 728.9, w: 4.5, dots: [[594.1, 715.8], [594.1, 721.0], [594.1, 726.3]] }
      ]
    },
    {
      id: 'SA4_TABLE', actionId: 'sa4', sigKey: 'sa4_pos', regions: ['overview', 'dc110_ctrl', 'dc24', 'ac380'],
      positions: [
        { val: 'off', label: '停止 (0°)', x: 547.4, y0: 545.4, y1: 581.9, w: 10.6, dots: [] },
        { val: 'half', label: '半灯 (45°: 3-4, 5-6)', x: 558.2, y0: 545.4, y1: 581.9, w: 10.6, dots: [[558.2, 569.9], [558.2, 577.9]] },
        { val: 'full', label: '全灯 (90°: 1-2, 3-4, 5-6)', x: 569.1, y0: 545.4, y1: 581.9, w: 10.6, dots: [[569.1, 561.8], [569.1, 569.9], [569.1, 577.9]] }
      ]
    }
  ];

  TKDG.cadData = {
    VIEWBOX: CAD_VIEWBOX,
    REGIONS: CAD_REGIONS,
    WIRES: CAD_WIRES,
    SIGNAL_WIRES: SIGNAL_WIRES,
    ROTARY_SWITCHES: ROTARY_SWITCHES,
    BREAKERS: CAD_BREAKERS,
    COMPONENTS: CAD_COMPONENTS,
    PROBES: CAD_PROBES
  };
})(typeof window !== 'undefined' ? window : globalThis);
