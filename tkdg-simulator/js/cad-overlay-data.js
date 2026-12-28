/**
 * TKDG-1T2-29(硬座) — 1:1 原版 CAD 原理图动态叠加坐标数据
 * 坐标系: 与 TKDG-1T2-29-351415.pdf 顶层视图一致 (1190 x 841 pt)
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

  // 各电压等级标签页在原版 CAD 上的精确视口裁剪与高亮遮罩区域
  var CAD_REGIONS = {
    overview: {
      title: '1:1 原版 CAD 电气原理图 — 全柜动态仿真',
      vb: '32 10 1126 820',
      highlights: []
    },
    dc600: {
      title: 'DC600V 主供电、客室电热(DR15/DR16)与绝缘监测 (原图 1A–3C)',
      vb: '55 28 430 320',
      highlights: [
        [75, 42, 360, 128],
        [100, 165, 92, 130],
        [285, 168, 122, 168]
      ]
    },
    ac380: {
      title: 'AC380V 三相动力回路 — 逆变器 / 空调1·2机组 (原图 1B–5D)',
      vb: '85 162 560 315',
      highlights: [
        [102, 168, 118, 115],
        [395, 195, 192, 128],
        [448, 338, 185, 135]
      ]
    },
    ac_neutral: {
      title: 'AC220V 三相四线零线网、排风机、开水炉与伴热 (原图 1C–3D)',
      vb: '105 268 235 322',
      highlights: [
        [110, 278, 118, 42],
        [125, 392, 185, 200]
      ]
    },
    dc110_ctrl: {
      title: 'DC110V 控制、SA1/SA2 切换、互锁与 HL1–HL6 (原图 3A–6D)',
      vb: '452 44 420 510',
      highlights: [
        [462, 52, 386, 222],
        [698, 480, 152, 72]
      ]
    },
    dc110_load: {
      title: 'DC110V 母线分段与全车负载配电 (原图 Row E: 1E–8E)',
      vb: '42 580 1085 190',
      highlights: []
    },
    dc48: {
      title: 'DC48V 尾灯电源(DY2) 与列尾电源(DY3) (原图 5E–8E)',
      vb: '702 584 222 108',
      highlights: [
        [718, 594, 182, 82]
      ]
    },
    dc24: {
      title: 'DC24V 电源模块(DY1) 与 PLC1 / PLC2 逻辑控制 (原图 3B–8D)',
      vb: '310 135 835 450',
      highlights: [
        [602, 268, 120, 48],
        [330, 325, 118, 205],
        [875, 145, 260, 410]
      ]
    },
    dc12: {
      title: 'DC12V (±12V) 传感器电源与霍尔采样组 (DY1 / JK1~JK14)',
      vb: '220 40 495 360',
      highlights: [
        [240, 48, 198, 128],
        [240, 175, 100, 115],
        [478, 192, 95, 42],
        [530, 342, 88, 42],
        [602, 268, 115, 48]
      ]
    }
  };

  // 可点击实时动态导线 (精确对齐原版 CAD 走线)
  var CAD_WIRES = [
    // DC600V 主供电 (1A-3B)
    { id: '+601', regions: ['overview', 'dc600'], pts: [[110, 68], [218, 68]], width: 2.2 },
    { id: '-601', regions: ['overview', 'dc600'], pts: [[110, 82], [218, 82]], width: 2.2 },
    { id: '+611', regions: ['overview', 'dc600'], pts: [[235, 68], [330, 68]], width: 2.1 },
    { id: '-611', regions: ['overview', 'dc600'], pts: [[235, 82], [330, 82]], width: 2.1 },
    { id: '+602', regions: ['overview', 'dc600'], pts: [[110, 102], [218, 102]], width: 2.2 },
    { id: '-602', regions: ['overview', 'dc600'], pts: [[110, 116], [218, 116]], width: 2.2 },
    { id: '+621', regions: ['overview', 'dc600'], pts: [[235, 102], [330, 102]], width: 2.1 },
    { id: '-621', regions: ['overview', 'dc600'], pts: [[235, 116], [330, 116]], width: 2.1 },
    { id: '+600', regions: ['overview', 'dc600'], pts: [[349, 68], [398, 68]], width: 2.4 },
    { id: '-600', regions: ['overview', 'dc600'], pts: [[349, 82], [385, 82]], width: 2.4 },
    { id: '+631', regions: ['overview', 'dc600'], pts: [[235, 143], [272, 143]], width: 2.0 },
    { id: '-631', regions: ['overview', 'dc600'], pts: [[235, 156], [272, 156]], width: 2.0 },
    { id: '+603', regions: ['overview', 'dc600'], pts: [[148, 158], [218, 158]], width: 2.0 },
    { id: '-603', regions: ['overview', 'dc600'], pts: [[148, 164], [218, 164]], width: 2.0 },
    { id: '+118', regions: ['overview', 'dc600'], pts: [[398, 56], [422, 56], [422, 76]], width: 1.8 },
    { id: '200', regions: ['overview', 'dc600', 'dc110_ctrl'], pts: [[415, 97], [442, 97]], width: 1.7 },
    // 客室电热 I / II (DR15 / DR16)
    { id: '+605', regions: ['overview', 'dc600'], pts: [[336, 196], [336, 224]], width: 2.0 },
    { id: '+606', regions: ['overview', 'dc600'], pts: [[386, 196], [386, 224]], width: 2.0 },
    { id: '+615', regions: ['overview', 'dc600'], pts: [[335, 268], [335, 304]], width: 2.0 },
    { id: '-615', regions: ['overview', 'dc600'], pts: [[348, 268], [348, 304]], width: 2.0 },
    { id: '+616', regions: ['overview', 'dc600'], pts: [[385, 268], [385, 304]], width: 2.0 },
    { id: '-616', regions: ['overview', 'dc600'], pts: [[398, 268], [398, 304]], width: 2.0 },

    // AC380V 逆变输出与空调机组1/2
    { id: 'U1', regions: ['overview', 'dc600', 'ac380'], pts: [[148, 177], [220, 177]], width: 2.0 },
    { id: 'V1', regions: ['overview', 'dc600', 'ac380'], pts: [[148, 184], [220, 184]], width: 2.0 },
    { id: 'W1', regions: ['overview', 'dc600', 'ac380'], pts: [[148, 191], [220, 191]], width: 2.0 },
    { id: 'U2', regions: ['overview', 'dc600', 'ac380'], pts: [[148, 242], [220, 242]], width: 2.0 },
    { id: 'V2', regions: ['overview', 'dc600', 'ac380'], pts: [[148, 249], [220, 249]], width: 2.0 },
    { id: 'W2', regions: ['overview', 'dc600', 'ac380'], pts: [[148, 256], [220, 256]], width: 2.0 },
    { id: 'U16', regions: ['overview', 'ac380'], pts: [[482, 256], [482, 294]], width: 2.0 },
    { id: 'U17', regions: ['overview', 'ac380'], pts: [[456, 256], [456, 294]], width: 1.9 },
    { id: 'U14', regions: ['overview', 'ac380'], pts: [[522, 256], [522, 294]], width: 1.9 },
    { id: 'U11', regions: ['overview', 'ac380'], pts: [[554, 256], [554, 294]], width: 1.9 },
    { id: 'U18', regions: ['overview', 'ac380'], pts: [[435, 260], [435, 294]], width: 1.8 },
    { id: 'U19', regions: ['overview', 'ac380'], pts: [[415, 260], [415, 294]], width: 1.8 },
    { id: 'U26', regions: ['overview', 'ac380'], pts: [[530, 405], [530, 444]], width: 2.0 },
    { id: 'U27', regions: ['overview', 'ac380'], pts: [[504, 405], [504, 444]], width: 1.9 },
    { id: 'U28', regions: ['overview', 'ac380'], pts: [[482, 408], [482, 444]], width: 1.8 },
    { id: 'U29', regions: ['overview', 'ac380'], pts: [[462, 408], [462, 444]], width: 1.8 },

    // AC220V 三相四线零线网 (1C-3D)
    { id: 'U3', regions: ['overview', 'ac_neutral'], pts: [[158, 287], [220, 287]], width: 2.0 },
    { id: 'V3', regions: ['overview', 'ac_neutral'], pts: [[158, 293], [220, 293]], width: 2.0 },
    { id: 'W3', regions: ['overview', 'ac_neutral'], pts: [[158, 299], [220, 299]], width: 2.0 },
    { id: 'N3', regions: ['overview', 'ac_neutral'], pts: [[158, 305], [220, 305]], width: 2.6 },
    { id: 'U210', regions: ['overview', 'ac_neutral'], pts: [[170, 414], [204, 414]], width: 1.8 },
    { id: 'N210', regions: ['overview', 'ac_neutral'], pts: [[170, 419], [204, 419]], width: 1.8 },
    { id: 'U212', regions: ['overview', 'ac_neutral'], pts: [[190, 452], [240, 452]], width: 1.8 },
    { id: 'N212', regions: ['overview', 'ac_neutral'], pts: [[190, 458], [240, 458]], width: 1.8 },
    { id: 'U7', regions: ['overview', 'ac_neutral'], pts: [[176, 476], [224, 476]], width: 1.8 },
    { id: 'N7', regions: ['overview', 'ac_neutral'], pts: [[176, 488], [224, 488]], width: 2.2 },
    { id: 'U34', regions: ['overview', 'ac380', 'ac_neutral'], pts: [[176, 504], [240, 504]], width: 1.8 },
    { id: 'V34', regions: ['overview', 'ac380', 'ac_neutral'], pts: [[176, 510], [240, 510]], width: 1.8 },
    { id: 'W34', regions: ['overview', 'ac380', 'ac_neutral'], pts: [[176, 516], [240, 516]], width: 1.8 },
    { id: 'U31', regions: ['overview', 'ac_neutral'], pts: [[176, 532], [240, 532]], width: 1.7 },
    { id: 'V31', regions: ['overview', 'ac_neutral'], pts: [[176, 538], [240, 538]], width: 1.7 },
    { id: 'W31', regions: ['overview', 'ac_neutral'], pts: [[176, 544], [240, 544]], width: 1.7 },
    { id: 'N31', regions: ['overview', 'ac_neutral'], pts: [[176, 550], [240, 550]], width: 2.2 },
    { id: 'U32', regions: ['overview', 'ac_neutral'], pts: [[176, 560], [240, 560]], width: 1.7 },
    { id: 'V32', regions: ['overview', 'ac_neutral'], pts: [[176, 566], [240, 566]], width: 1.7 },
    { id: 'W32', regions: ['overview', 'ac_neutral'], pts: [[176, 572], [240, 572]], width: 1.7 },
    { id: 'N32', regions: ['overview', 'ac_neutral'], pts: [[176, 578], [240, 578]], width: 2.2 },

    // DC110V 控制与互锁 (4A-6B)
    { id: '+111A', regions: ['overview', 'dc110_ctrl'], pts: [[470, 95], [492, 95]], width: 2.0 },
    { id: '540', regions: ['overview', 'dc110_ctrl'], pts: [[516, 95], [546, 95]], width: 1.9 },
    { id: '+191', regions: ['overview', 'dc110_ctrl'], pts: [[546, 95], [574, 95]], width: 1.9 },
    { id: '541', regions: ['overview', 'dc110_ctrl'], pts: [[516, 112], [546, 112]], width: 1.9 },
    { id: '+192', regions: ['overview', 'dc110_ctrl'], pts: [[546, 112], [574, 112]], width: 1.9 },
    { id: '+141', regions: ['overview', 'dc110_ctrl'], pts: [[482, 148], [516, 148]], width: 1.9 },
    { id: '198A', regions: ['overview', 'dc110_ctrl'], pts: [[554, 148], [580, 148]], width: 2.0 },
    { id: '+112', regions: ['overview', 'dc110_ctrl'], pts: [[642, 76], [685, 76]], width: 2.2 },
    { id: '-112', regions: ['overview', 'dc110_ctrl'], pts: [[642, 94], [685, 94]], width: 2.2 },
    { id: '+151', regions: ['overview', 'dc110_ctrl'], pts: [[678, 228], [712, 228]], width: 2.0 },
    { id: '+152', regions: ['overview', 'dc110_ctrl'], pts: [[678, 245], [712, 245]], width: 2.0 },

    // DY1 电源 (±24V / ±12V / AGND)
    { id: '+114', regions: ['overview', 'dc24', 'dc12'], pts: [[632, 282], [662, 282]], width: 2.0 },
    { id: '+24V', regions: ['overview', 'dc24'], pts: [[706, 278], [732, 278]], width: 2.2 },
    { id: '-24V', regions: ['overview', 'dc24'], pts: [[706, 287], [732, 287]], width: 2.2 },
    { id: '+12V', regions: ['overview', 'dc12'], pts: [[674, 304], [674, 322]], width: 2.2 },
    { id: '-12V', regions: ['overview', 'dc12'], pts: [[686, 304], [686, 322]], width: 2.2 },
    { id: 'AGND', regions: ['overview', 'dc12'], pts: [[698, 304], [698, 322]], width: 2.2 },

    // Row E: DC110V 母线分段与负载配电 (1E-8E)
    { id: '+110', regions: ['overview', 'dc110_load'], pts: [[68, 611], [106, 611]], width: 2.5 },
    { id: '-110', regions: ['overview', 'dc110_load'], pts: [[68, 664], [106, 664]], width: 2.5 },
    { id: '+142', regions: ['overview', 'dc110_load'], pts: [[124, 611], [206, 611]], width: 2.4 },
    { id: '+121', regions: ['overview', 'dc110_load'], pts: [[222, 624], [672, 624]], width: 2.6 },
    { id: '+113', regions: ['overview', 'dc110_load'], pts: [[124, 636], [228, 636]], width: 2.3 },
    { id: '+111', regions: ['overview', 'dc110_load'], pts: [[244, 636], [282, 636]], width: 2.4 },
    { id: '-111', regions: ['overview', 'dc110_load'], pts: [[124, 664], [250, 664]], width: 2.4 },
    { id: '+130', regions: ['overview', 'dc110_load'], pts: [[264, 660], [264, 692]], width: 1.9 },
    { id: '+135', regions: ['overview', 'dc110_load'], pts: [[276, 660], [276, 692]], width: 1.9 },
    { id: '+101', regions: ['overview', 'dc110_load'], pts: [[297, 660], [297, 692]], width: 1.9 },
    { id: '+103', regions: ['overview', 'dc110_load'], pts: [[315, 660], [315, 692]], width: 1.9 },
    { id: '+136', regions: ['overview', 'dc110_load'], pts: [[335, 660], [335, 692]], width: 1.8 },
    { id: '+122', regions: ['overview', 'dc110_load'], pts: [[358, 660], [358, 692]], width: 1.8 },
    { id: '+140', regions: ['overview', 'dc110_load'], pts: [[373, 660], [373, 692]], width: 1.9 },
    { id: '+129', regions: ['overview', 'dc110_load'], pts: [[389, 660], [389, 692]], width: 1.8 },
    { id: '+189', regions: ['overview', 'dc110_load'], pts: [[417, 660], [417, 692]], width: 1.8 },
    { id: '+132', regions: ['overview', 'dc110_load'], pts: [[629, 660], [629, 692]], width: 1.8 },
    { id: '+131', regions: ['overview', 'dc110_load'], pts: [[649, 660], [649, 692]], width: 1.8 },
    { id: '+143', regions: ['overview', 'dc110_load'], pts: [[669, 660], [669, 692]], width: 1.8 },
    { id: '+117A', regions: ['overview', 'dc110_load'], pts: [[931, 660], [931, 692]], width: 1.8 },

    // DC48V (5E-8E)
    { id: '+148', regions: ['overview', 'dc110_load', 'dc48'], pts: [[764, 602], [786, 602]], width: 2.2 },
    { id: '+48V1', regions: ['overview', 'dc110_load', 'dc48'], pts: [[854, 601], [886, 601]], width: 2.4 },
    { id: '-48V', regions: ['overview', 'dc110_load', 'dc48'], pts: [[830, 610], [886, 610]], width: 2.2 },
    { id: '+158', regions: ['overview', 'dc110_load', 'dc48'], pts: [[764, 634], [786, 634]], width: 2.2 },
    { id: '+48V3', regions: ['overview', 'dc110_load', 'dc48'], pts: [[854, 633], [886, 633]], width: 2.4 },
    { id: '-48V1', regions: ['overview', 'dc110_load', 'dc48'], pts: [[830, 642], [886, 642]], width: 2.2 }
  ];

  // 可点击断路器/熔断器 (精确落在原版 CAD 符号位置)
  var CAD_BREAKERS = [
    { id: 'Q1', x: 240, y: 76, regions: ['overview', 'dc600'] },
    { id: 'Q2', x: 240, y: 110, regions: ['overview', 'dc600'] },
    { id: 'Q3', x: 240, y: 150, regions: ['overview', 'dc600'] },
    { id: 'FU1', x: 336, y: 184, regions: ['overview', 'dc600'] },
    { id: 'FU2', x: 386, y: 184, regions: ['overview', 'dc600'] },
    { id: 'Q15', x: 340, y: 236, regions: ['overview', 'dc600'] },
    { id: 'Q16', x: 390, y: 236, regions: ['overview', 'dc600'] },
    { id: 'Q11', x: 538, y: 200, regions: ['overview', 'ac380'] },
    { id: 'Q21', x: 590, y: 354, regions: ['overview', 'ac380'] },
    { id: 'Q14', x: 425, y: 248, regions: ['overview', 'ac380'] },
    { id: 'Q13', x: 445, y: 248, regions: ['overview', 'ac380'] },
    { id: 'Q24', x: 462, y: 396, regions: ['overview', 'ac380'] },
    { id: 'Q23', x: 482, y: 396, regions: ['overview', 'ac380'] },
    { id: 'Q8', x: 248, y: 455, regions: ['overview', 'ac_neutral'] },
    { id: 'Q5', x: 232, y: 482, regions: ['overview', 'ac_neutral'] },
    { id: 'Q6', x: 248, y: 509, regions: ['overview', 'ac380', 'ac_neutral'] },
    { id: 'Q17', x: 248, y: 540, regions: ['overview', 'ac_neutral'] },
    { id: 'Q22', x: 248, y: 568, regions: ['overview', 'ac_neutral'] },
    { id: 'Q18', x: 475, y: 148, regions: ['overview', 'dc110_ctrl'] },
    { id: 'Q4', x: 632, y: 76, regions: ['overview', 'dc110_ctrl'] },
    { id: 'Q41', x: 688, y: 155, regions: ['overview', 'dc110_ctrl'] },
    { id: 'Q42', x: 688, y: 178, regions: ['overview', 'dc110_ctrl'] },
    { id: 'FU16', x: 622, y: 282, regions: ['overview', 'dc24', 'dc12'] },
    // Row E
    { id: 'Q30', x: 114, y: 611, regions: ['overview', 'dc110_load'] },
    { id: 'Q44', x: 114, y: 632, regions: ['overview', 'dc110_load'] },
    { id: 'Q20', x: 114, y: 664, regions: ['overview', 'dc110_load'] },
    { id: 'Q19', x: 236, y: 635, regions: ['overview', 'dc110_load'] },
    { id: 'Q36', x: 264, y: 649, regions: ['overview', 'dc110_load'] },
    { id: 'Q35', x: 276, y: 649, regions: ['overview', 'dc110_load'] },
    { id: 'Q9', x: 297, y: 649, regions: ['overview', 'dc110_load'] },
    { id: 'Q10', x: 315, y: 649, regions: ['overview', 'dc110_load'] },
    { id: 'Q45', x: 335, y: 649, regions: ['overview', 'dc110_load'] },
    { id: 'Q37', x: 358, y: 649, regions: ['overview', 'dc110_load'] },
    { id: 'Q38', x: 373, y: 649, regions: ['overview', 'dc110_load'] },
    { id: 'Q29', x: 389, y: 649, regions: ['overview', 'dc110_load'] },
    { id: 'Q89', x: 417, y: 649, regions: ['overview', 'dc110_load'] },
    { id: 'FU12', x: 482, y: 649, regions: ['overview', 'dc110_load'] },
    { id: 'FU18', x: 530, y: 649, regions: ['overview', 'dc110_load'] },
    { id: 'Q32', x: 632, y: 649, regions: ['overview', 'dc110_load'] },
    { id: 'Q31', x: 652, y: 649, regions: ['overview', 'dc110_load'] },
    { id: 'Q43', x: 672, y: 649, regions: ['overview', 'dc110_load'] },
    { id: 'FU15', x: 754, y: 602, regions: ['overview', 'dc110_load', 'dc48'] },
    { id: 'FU11', x: 845, y: 602, regions: ['overview', 'dc110_load', 'dc48'] },
    { id: 'FU24', x: 754, y: 634, regions: ['overview', 'dc110_load', 'dc48'] },
    { id: 'FU25', x: 845, y: 634, regions: ['overview', 'dc110_load', 'dc48'] },
    { id: 'Q12', x: 935, y: 649, regions: ['overview', 'dc110_load'] }
  ];

  // 动态发光/可点击器件状态覆盖层
  var CAD_COMPONENTS = [
    { id: 'KM1', wireId: 'KM1_COIL', x: 332, y: 64, w: 18, h: 24, kind: 'relay', regions: ['overview', 'dc600'] },
    { id: 'KM2', wireId: 'KM2_NC', x: 332, y: 98, w: 18, h: 24, kind: 'relay', regions: ['overview', 'dc600'] },
    { id: 'JYJC', wireId: '200', x: 382, y: 84, w: 34, h: 36, kind: 'jyjc', regions: ['overview', 'dc600'] },
    { id: 'DR15', wireId: 'DR15_INSUL', x: 326, y: 294, w: 30, h: 28, kind: 'heater', label: 'DR15', regions: ['overview', 'dc600'] },
    { id: 'DR16', wireId: 'DR16_INSUL', x: 376, y: 294, w: 30, h: 28, kind: 'heater', label: 'DR16', regions: ['overview', 'dc600'] },
    { id: 'NBQ1', x: 118, y: 168, w: 36, h: 52, kind: 'nbq1', regions: ['overview', 'dc600', 'ac380'] },
    { id: 'NBQ2', x: 118, y: 224, w: 36, h: 52, kind: 'nbq2', regions: ['overview', 'dc600', 'ac380'] },
    { id: 'CDQ', x: 112, y: 336, w: 56, h: 46, kind: 'cdq', regions: ['overview', 'dc600'] },
    { id: 'DY1', x: 660, y: 272, w: 48, h: 28, kind: 'dy1', regions: ['overview', 'dc24', 'dc12'] },
    { id: 'DY2', wireId: 'FU15_FUSE', x: 786, y: 595, w: 44, h: 24, kind: 'dy2', regions: ['overview', 'dc110_load', 'dc48'] },
    { id: 'DY3', wireId: 'FU24_FUSE', x: 786, y: 627, w: 44, h: 24, kind: 'dy3', regions: ['overview', 'dc110_load', 'dc48'] },
    { id: 'PLC1', x: 900, y: 148, w: 60, h: 290, kind: 'plc1', regions: ['overview', 'dc24'] },
    { id: 'PLC2', x: 340, y: 338, w: 92, h: 158, kind: 'plc2', regions: ['overview', 'dc24'] },
    // 发光柜面指示灯 HL1~HL6 (原图 6D)
    { id: 'HL1', x: 716, y: 517, kind: 'lamp', regions: ['overview', 'dc110_ctrl'] },
    { id: 'HL2', x: 737, y: 517, kind: 'lamp', regions: ['overview', 'dc110_ctrl'] },
    { id: 'HL3', x: 757, y: 517, kind: 'lamp', regions: ['overview', 'dc110_ctrl'] },
    { id: 'HL4', x: 778, y: 517, kind: 'lamp', regions: ['overview', 'dc110_ctrl'] },
    { id: 'HL5', x: 800, y: 517, kind: 'lamp', regions: ['overview', 'dc110_ctrl'] },
    { id: 'HL6', x: 820, y: 517, kind: 'lamp', regions: ['overview', 'dc110_ctrl'] }
  ];

  // 可点击万用表蓝点测点 (对齐原版 CAD 关键端子)
  var CAD_PROBES = [
    { id: '+600', x: 365, y: 68, label: '+600', regions: ['overview', 'dc600'] },
    { id: '-600', x: 365, y: 82, label: '-600', regions: ['overview', 'dc600'] },
    { id: '+615', x: 335, y: 280, label: '+615', regions: ['dc600'] },
    { id: '+616', x: 385, y: 280, label: '+616', regions: ['dc600'] },
    { id: 'U3', x: 205, y: 287, label: 'U3', regions: ['ac_neutral'] },
    { id: 'V3', x: 205, y: 293, label: 'V3', regions: ['ac_neutral'] },
    { id: 'W3', x: 205, y: 299, label: 'W3', regions: ['ac_neutral'] },
    { id: 'N3', x: 205, y: 305, label: 'N3', regions: ['overview', 'ac_neutral'] },
    { id: 'N7', x: 200, y: 488, label: 'N7', regions: ['ac_neutral'] },
    { id: 'U34', x: 200, y: 504, label: 'U34', regions: ['ac380', 'ac_neutral'] },
    { id: 'U212', x: 215, y: 452, label: 'U212', regions: ['ac_neutral'] },
    { id: 'N212', x: 215, y: 458, label: 'N212', regions: ['ac_neutral'] },
    { id: 'U16', x: 482, y: 274, label: 'U16', regions: ['ac380'] },
    { id: '198A', x: 568, y: 148, label: '198A', regions: ['dc110_ctrl'] },
    { id: '+191', x: 558, y: 95, label: '+191', regions: ['dc110_ctrl'] },
    { id: '+112', x: 662, y: 76, label: '+112', regions: ['dc110_ctrl'] },
    { id: '-112', x: 662, y: 94, label: '-112', regions: ['dc110_ctrl'] },
    { id: '+110', x: 86, y: 611, label: '+110', regions: ['dc110_load'] },
    { id: '-110', x: 86, y: 664, label: '-110', regions: ['dc110_load'] },
    { id: '+121', x: 350, y: 624, label: '+121', regions: ['dc110_load'] },
    { id: '+113', x: 185, y: 636, label: '+113', regions: ['dc110_load'] },
    { id: '+111', x: 264, y: 636, label: '+111', regions: ['dc110_load'] },
    { id: '-111', x: 185, y: 664, label: '-111', regions: ['overview', 'dc110_load'] },
    { id: '+48V1', x: 874, y: 601, label: '+48V1', regions: ['dc110_load', 'dc48'] },
    { id: '-48V', x: 874, y: 610, label: '-48V', regions: ['dc48'] },
    { id: '+48V3', x: 874, y: 633, label: '+48V3', regions: ['dc110_load', 'dc48'] },
    { id: '-48V1', x: 874, y: 642, label: '-48V1', regions: ['dc48'] },
    { id: '+24V', x: 720, y: 278, label: '+24V', regions: ['dc24'] },
    { id: '-24V', x: 720, y: 287, label: '-24V', regions: ['dc24'] },
    { id: '+12V', x: 674, y: 316, label: '+12V', regions: ['dc12'] },
    { id: '-12V', x: 686, y: 316, label: '-12V', regions: ['dc12'] },
    { id: 'AGND', x: 698, y: 316, label: 'AGND', regions: ['dc12'] },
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
