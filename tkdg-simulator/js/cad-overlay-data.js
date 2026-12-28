/**
 * TKDG-1T2-29(硬座) — 1:1 原版 CAD 原理图动态叠加坐标数据 (全区域精确校准版)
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
      vb: '85 162 560 315',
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

  // 可点击实时动态导线 (精确对齐原版 CAD 走线)
  var CAD_WIRES = [
    // DC600V 主供电 (1A-3B)
    { id: '+601', regions: ['overview', 'dc600'], pts: [[110, 68], [228, 68]], width: 2.2 },
    { id: '-601', regions: ['overview', 'dc600'], pts: [[110, 82], [228, 82]], width: 2.2 },
    { id: '+611', regions: ['overview', 'dc600'], pts: [[248, 68], [330, 68]], width: 2.1 },
    { id: '-611', regions: ['overview', 'dc600'], pts: [[248, 82], [330, 82]], width: 2.1 },
    { id: '+602', regions: ['overview', 'dc600'], pts: [[110, 102], [228, 102]], width: 2.2 },
    { id: '-602', regions: ['overview', 'dc600'], pts: [[110, 116], [228, 116]], width: 2.2 },
    { id: '+621', regions: ['overview', 'dc600'], pts: [[248, 102], [330, 102]], width: 2.1 },
    { id: '-621', regions: ['overview', 'dc600'], pts: [[248, 116], [330, 116]], width: 2.1 },
    { id: '+600', regions: ['overview', 'dc600'], pts: [[349, 68], [398, 68]], width: 2.4 },
    { id: '-600', regions: ['overview', 'dc600'], pts: [[349, 82], [385, 82]], width: 2.4 },
    { id: '+631', regions: ['overview', 'dc600'], pts: [[248, 143], [276, 143]], width: 2.0 },
    { id: '-631', regions: ['overview', 'dc600'], pts: [[248, 156], [276, 156]], width: 2.0 },
    { id: '+603', regions: ['overview', 'dc600'], pts: [[148, 158], [228, 158]], width: 2.0 },
    { id: '-603', regions: ['overview', 'dc600'], pts: [[148, 164], [228, 164]], width: 2.0 },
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
    { id: 'U19', regions: ['overview', 'ac380'], pts: [[440, 264], [440, 294]], width: 1.8 },
    { id: 'U18', regions: ['overview', 'ac380'], pts: [[458, 264], [458, 294]], width: 1.8 },
    { id: 'U17', regions: ['overview', 'ac380'], pts: [[483, 256], [483, 294]], width: 1.9 },
    { id: 'U16', regions: ['overview', 'ac380'], pts: [[511, 256], [511, 294]], width: 2.0 },
    { id: 'U14', regions: ['overview', 'ac380'], pts: [[552, 256], [552, 294]], width: 1.9 },
    { id: 'U11', regions: ['overview', 'ac380'], pts: [[584, 256], [584, 294]], width: 1.9 },
    { id: 'U29', regions: ['overview', 'ac380'], pts: [[488, 412], [488, 444]], width: 1.8 },
    { id: 'U28', regions: ['overview', 'ac380'], pts: [[506, 412], [506, 444]], width: 1.8 },
    { id: 'U27', regions: ['overview', 'ac380'], pts: [[532, 406], [532, 444]], width: 1.9 },
    { id: 'U26', regions: ['overview', 'ac380'], pts: [[560, 406], [560, 444]], width: 2.0 },

    // AC220V 三相四线零线网 (1C-3D)
    { id: 'U3', regions: ['overview', 'ac_neutral'], pts: [[158, 290], [224, 290]], width: 2.0 },
    { id: 'V3', regions: ['overview', 'ac_neutral'], pts: [[158, 296], [224, 296]], width: 2.0 },
    { id: 'W3', regions: ['overview', 'ac_neutral'], pts: [[158, 302], [224, 302]], width: 2.0 },
    { id: 'N3', regions: ['overview', 'ac_neutral'], pts: [[158, 308], [224, 308]], width: 2.6 },
    { id: 'U210', regions: ['overview', 'ac_neutral'], pts: [[172, 417], [220, 417]], width: 1.8 },
    { id: 'N210', regions: ['overview', 'ac_neutral'], pts: [[172, 422], [220, 422]], width: 1.8 },
    { id: 'U212', regions: ['overview', 'ac_neutral'], pts: [[190, 456], [242, 456]], width: 1.8 },
    { id: 'N212', regions: ['overview', 'ac_neutral'], pts: [[190, 462], [242, 462]], width: 1.8 },
    { id: 'U7', regions: ['overview', 'ac_neutral'], pts: [[176, 478], [234, 478]], width: 1.8 },
    { id: 'N7', regions: ['overview', 'ac_neutral'], pts: [[176, 490], [234, 490]], width: 2.2 },
    { id: 'U34', regions: ['overview', 'ac380', 'ac_neutral'], pts: [[176, 510], [242, 510]], width: 1.8 },
    { id: 'V34', regions: ['overview', 'ac380', 'ac_neutral'], pts: [[176, 516], [242, 516]], width: 1.8 },
    { id: 'W34', regions: ['overview', 'ac380', 'ac_neutral'], pts: [[176, 522], [242, 522]], width: 1.8 },
    { id: 'U31', regions: ['overview', 'ac_neutral'], pts: [[176, 538], [242, 538]], width: 1.7 },
    { id: 'V31', regions: ['overview', 'ac_neutral'], pts: [[176, 544], [242, 544]], width: 1.7 },
    { id: 'W31', regions: ['overview', 'ac_neutral'], pts: [[176, 550], [242, 550]], width: 1.7 },
    { id: 'N31', regions: ['overview', 'ac_neutral'], pts: [[176, 556], [242, 556]], width: 2.2 },
    { id: 'U32', regions: ['overview', 'ac_neutral'], pts: [[176, 567], [242, 567]], width: 1.7 },
    { id: 'V32', regions: ['overview', 'ac_neutral'], pts: [[176, 573], [242, 573]], width: 1.7 },
    { id: 'W32', regions: ['overview', 'ac_neutral'], pts: [[176, 579], [242, 579]], width: 1.7 },
    { id: 'N32', regions: ['overview', 'ac_neutral'], pts: [[176, 585], [242, 585]], width: 2.2 },

    // DC110V 控制与互锁 (4A-6B)
    { id: '+111A', regions: ['overview', 'dc110_ctrl'], pts: [[472, 95], [500, 95]], width: 2.0 },
    { id: '540', regions: ['overview', 'dc110_ctrl'], pts: [[522, 95], [552, 95]], width: 1.9 },
    { id: '+191', regions: ['overview', 'dc110_ctrl'], pts: [[552, 95], [582, 95]], width: 1.9 },
    { id: '541', regions: ['overview', 'dc110_ctrl'], pts: [[522, 114], [552, 114]], width: 1.9 },
    { id: '+192', regions: ['overview', 'dc110_ctrl'], pts: [[552, 114], [582, 114]], width: 1.9 },
    { id: '+141', regions: ['overview', 'dc110_ctrl'], pts: [[490, 148], [520, 148]], width: 1.9 },
    { id: '198A', regions: ['overview', 'dc110_ctrl'], pts: [[562, 148], [586, 148]], width: 2.0 },
    { id: '+112', regions: ['overview', 'dc110_ctrl'], pts: [[648, 75], [692, 75]], width: 2.2 },
    { id: '-112', regions: ['overview', 'dc110_ctrl'], pts: [[648, 95], [692, 95]], width: 2.2 },
    { id: '+151', regions: ['overview', 'dc110_ctrl'], pts: [[682, 230], [718, 230]], width: 2.0 },
    { id: '+152', regions: ['overview', 'dc110_ctrl'], pts: [[682, 247], [718, 247]], width: 2.0 },

    // DY1 电源 (±24V / ±12V / AGND)
    { id: '+114', regions: ['overview', 'dc24', 'dc12'], pts: [[650, 282], [668, 282]], width: 2.0 },
    { id: '+24V', regions: ['overview', 'dc24'], pts: [[712, 279], [736, 279]], width: 2.2 },
    { id: '-24V', regions: ['overview', 'dc24'], pts: [[712, 288], [736, 288]], width: 2.2 },
    { id: '+12V', regions: ['overview', 'dc12'], pts: [[680, 302], [680, 318]], width: 2.2 },
    { id: '-12V', regions: ['overview', 'dc12'], pts: [[690, 302], [690, 318]], width: 2.2 },
    { id: 'AGND', regions: ['overview', 'dc12'], pts: [[700, 302], [700, 318]], width: 2.2 },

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
    { id: '+148', regions: ['overview', 'dc110_load', 'dc48'], pts: [[786, 598], [800, 598]], width: 2.0 },
    { id: '+48V1', regions: ['overview', 'dc110_load', 'dc48'], pts: [[848, 598], [916, 598]], width: 2.2 },
    { id: '-48V', regions: ['overview', 'dc110_load', 'dc48'], pts: [[848, 604], [910, 604]], width: 2.0 },
    { id: '+158', regions: ['overview', 'dc110_load', 'dc48'], pts: [[786, 639], [800, 639]], width: 2.0 },
    { id: '+48V3', regions: ['overview', 'dc110_load', 'dc48'], pts: [[848, 639], [900, 639]], width: 2.2 },
    { id: '-48V1', regions: ['overview', 'dc110_load', 'dc48'], pts: [[848, 645], [895, 645]], width: 2.0 }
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
    { id: 'Q11', x: 556, y: 200, regions: ['overview', 'ac380'] },
    { id: 'Q21', x: 610, y: 354, regions: ['overview', 'ac380'] },
    { id: 'Q14', x: 442, y: 248, regions: ['overview', 'ac380'] },
    { id: 'Q13', x: 460, y: 248, regions: ['overview', 'ac380'] },
    { id: 'Q24', x: 490, y: 398, regions: ['overview', 'ac380'] },
    { id: 'Q23', x: 508, y: 398, regions: ['overview', 'ac380'] },
    { id: 'Q8', x: 256, y: 460, regions: ['overview', 'ac_neutral'] },
    { id: 'Q5', x: 242, y: 484, regions: ['overview', 'ac_neutral'] },
    { id: 'Q6', x: 256, y: 516, regions: ['overview', 'ac380', 'ac_neutral'] },
    { id: 'Q17', x: 256, y: 547, regions: ['overview', 'ac_neutral'] },
    { id: 'Q22', x: 256, y: 576, regions: ['overview', 'ac_neutral'] },
    { id: 'Q18', x: 482, y: 148, regions: ['overview', 'dc110_ctrl'] },
    { id: 'Q4', x: 640, y: 78, regions: ['overview', 'dc110_ctrl'] },
    { id: 'Q41', x: 678, y: 156, regions: ['overview', 'dc110_ctrl'] },
    { id: 'Q42', x: 678, y: 179, regions: ['overview', 'dc110_ctrl'] },
    { id: 'FU16', x: 644, y: 282, regions: ['overview', 'dc24', 'dc12'] },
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
    { id: 'FU15', x: 780, y: 598, regions: ['overview', 'dc110_load', 'dc48'] },
    { id: 'FU11', x: 870, y: 598, regions: ['overview', 'dc110_load', 'dc48'] },
    { id: 'FU24', x: 780, y: 639, regions: ['overview', 'dc110_load', 'dc48'] },
    { id: 'FU25', x: 870, y: 639, regions: ['overview', 'dc110_load', 'dc48'] },
    { id: 'Q12', x: 935, y: 649, regions: ['overview', 'dc110_load'] }
  ];

  // 动态发光/可点击器件状态覆盖层
  var CAD_COMPONENTS = [
    { id: 'KM1', wireId: 'KM1_COIL', x: 332, y: 64, w: 18, h: 24, kind: 'relay', regions: ['overview', 'dc600'] },
    { id: 'KM2', wireId: 'KM2_NC', x: 332, y: 98, w: 18, h: 24, kind: 'relay', regions: ['overview', 'dc600'] },
    { id: 'FU5_FUSE', wireId: 'FU5_FUSE', x: 268, y: 65, w: 14, h: 12, kind: 'fuse', label: 'FU5', regions: ['overview', 'dc600', 'dc12'] },
    { id: 'FU6_FUSE', wireId: 'FU6_FUSE', x: 268, y: 99, w: 14, h: 12, kind: 'fuse', label: 'FU6', regions: ['overview', 'dc600', 'dc12'] },
    { id: 'VD0_DIODE', wireId: 'VD0_DIODE', x: 547, y: 142, w: 14, h: 12, kind: 'fuse', label: 'VD0', regions: ['overview', 'dc110_ctrl'] },
    { id: 'JYJC', wireId: '200', x: 382, y: 84, w: 34, h: 36, kind: 'jyjc', regions: ['overview', 'dc600'] },
    { id: 'DR15', wireId: 'DR15_INSUL', x: 326, y: 294, w: 30, h: 28, kind: 'heater', label: 'DR15', regions: ['overview', 'dc600'] },
    { id: 'DR16', wireId: 'DR16_INSUL', x: 376, y: 294, w: 30, h: 28, kind: 'heater', label: 'DR16', regions: ['overview', 'dc600'] },
    { id: 'NBQ1', x: 104, y: 166, w: 22, h: 56, kind: 'nbq1', regions: ['overview', 'dc600', 'ac380'] },
    { id: 'NBQ2', x: 104, y: 228, w: 22, h: 56, kind: 'nbq2', regions: ['overview', 'dc600', 'ac380'] },
    { id: 'CDQ', x: 112, y: 335, w: 62, h: 48, kind: 'cdq', regions: ['overview', 'dc600', 'ac_neutral'] },
    { id: 'DY1', x: 668, y: 274, w: 44, h: 28, kind: 'dy1', regions: ['overview', 'dc24', 'dc12'] },
    { id: 'DY2', wireId: 'FU15_FUSE', x: 800, y: 591, w: 48, h: 28, kind: 'dy2', regions: ['overview', 'dc110_load', 'dc48'] },
    { id: 'DY3', wireId: 'FU24_FUSE', x: 800, y: 632, w: 48, h: 28, kind: 'dy3', regions: ['overview', 'dc110_load', 'dc48'] },
    { id: 'PLC1', x: 965, y: 124, w: 42, h: 422, kind: 'plc1', regions: ['overview', 'dc24'] },
    { id: 'PLC2', x: 384, y: 338, w: 68, h: 172, kind: 'plc2', regions: ['overview', 'dc24'] },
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
    { id: 'U3', x: 205, y: 290, label: 'U3', regions: ['ac_neutral'] },
    { id: 'V3', x: 205, y: 296, label: 'V3', regions: ['ac_neutral'] },
    { id: 'W3', x: 205, y: 302, label: 'W3', regions: ['ac_neutral'] },
    { id: 'N3', x: 205, y: 308, label: 'N3', regions: ['overview', 'ac_neutral'] },
    { id: 'N7', x: 200, y: 490, label: 'N7', regions: ['ac_neutral'] },
    { id: 'U34', x: 200, y: 510, label: 'U34', regions: ['ac380', 'ac_neutral'] },
    { id: 'U212', x: 215, y: 456, label: 'U212', regions: ['ac_neutral'] },
    { id: 'N212', x: 215, y: 462, label: 'N212', regions: ['ac_neutral'] },
    { id: 'U16', x: 511, y: 274, label: 'U16', regions: ['ac380'] },
    { id: '198A', x: 572, y: 148, label: '198A', regions: ['dc110_ctrl'] },
    { id: '+191', x: 562, y: 95, label: '+191', regions: ['dc110_ctrl'] },
    { id: '+112', x: 668, y: 75, label: '+112', regions: ['dc110_ctrl'] },
    { id: '-112', x: 668, y: 95, label: '-112', regions: ['dc110_ctrl'] },
    { id: '+110', x: 86, y: 611, label: '+110', regions: ['dc110_load'] },
    { id: '-110', x: 86, y: 664, label: '-110', regions: ['dc110_load'] },
    { id: '+121', x: 350, y: 624, label: '+121', regions: ['dc110_load'] },
    { id: '+113', x: 185, y: 636, label: '+113', regions: ['dc110_load'] },
    { id: '+111', x: 264, y: 636, label: '+111', regions: ['dc110_load'] },
    { id: '-111', x: 185, y: 664, label: '-111', regions: ['overview', 'dc110_load'] },
    { id: '+48V1', x: 894, y: 598, label: '+48V1', regions: ['dc110_load', 'dc48'] },
    { id: '-48V', x: 894, y: 604, label: '-48V', regions: ['dc48'] },
    { id: '+48V3', x: 894, y: 639, label: '+48V3', regions: ['dc110_load', 'dc48'] },
    { id: '-48V1', x: 894, y: 645, label: '-48V1', regions: ['dc48'] },
    { id: '+24V', x: 724, y: 279, label: '+24V', regions: ['dc24'] },
    { id: '-24V', x: 724, y: 288, label: '-24V', regions: ['dc24'] },
    { id: '+12V', x: 680, y: 312, label: '+12V', regions: ['dc12'] },
    { id: '-12V', x: 690, y: 312, label: '-12V', regions: ['dc12'] },
    { id: 'AGND', x: 700, y: 312, label: 'AGND', regions: ['dc12'] },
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
