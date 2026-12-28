/**
 * TKDG-1T2-29(硬座) — 1:1 原版 CAD 原理图动态叠加坐标数据 (全区域精确校准版 v2)
 * 坐标系: 与 TKDG-1T2-29-351415.pdf 顶层视图一致 (1190 x 841 pt)
 * 特点:
 *  - 所有空调机组1/2三相导线 (U/V/W)、水平汇流排、预热器、冷凝风机、蒸发风机、客室电热、DY1 均按 PDF 矢量坐标精确对齐
 *  - 断路器/熔断器热区紧贴开关触头本体，配合透明细框样式实现零文字遮挡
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

  // 可点击实时动态导线 (精确对齐原版 CAD 矢量走线，细线防遮挡)
  var CAD_WIRES = [
    // DC600V 主供电 (1A-3B)
    { id: '+601', regions: ['overview', 'dc600'], pts: [[110, 68], [228, 68]], width: 1.75 },
    { id: '-601', regions: ['overview', 'dc600'], pts: [[110, 82], [228, 82]], width: 1.75 },
    { id: '+611', regions: ['overview', 'dc600'], pts: [[248, 68], [330, 68]], width: 1.65 },
    { id: '-611', regions: ['overview', 'dc600'], pts: [[248, 82], [330, 82]], width: 1.65 },
    { id: '+602', regions: ['overview', 'dc600'], pts: [[110, 102], [228, 102]], width: 1.75 },
    { id: '-602', regions: ['overview', 'dc600'], pts: [[110, 116], [228, 116]], width: 1.75 },
    { id: '+621', regions: ['overview', 'dc600'], pts: [[248, 102], [330, 102]], width: 1.65 },
    { id: '-621', regions: ['overview', 'dc600'], pts: [[248, 116], [330, 116]], width: 1.65 },
    { id: '+600', regions: ['overview', 'dc600'], pts: [[349, 68], [398, 68]], width: 1.9 },
    { id: '-600', regions: ['overview', 'dc600'], pts: [[349, 82], [385, 82]], width: 1.9 },
    { id: '+631', regions: ['overview', 'dc600'], pts: [[248, 143], [276, 143]], width: 1.6 },
    { id: '-631', regions: ['overview', 'dc600'], pts: [[248, 156], [276, 156]], width: 1.6 },
    { id: '+603', regions: ['overview', 'dc600'], pts: [[148, 158], [228, 158]], width: 1.6 },
    { id: '-603', regions: ['overview', 'dc600'], pts: [[148, 164], [228, 164]], width: 1.6 },
    { id: '+118', regions: ['overview', 'dc600'], pts: [[398, 56], [422, 56], [422, 76]], width: 1.45 },
    { id: '200', regions: ['overview', 'dc600', 'dc110_ctrl'], pts: [[415, 97], [442, 97]], width: 1.4 },

    // 客室电热 I / II (DR15 / DR16) — 精确对齐 PDF 竖向双极走线
    { id: '+605', regions: ['overview', 'dc600'], pts: [[341.4, 190], [341.4, 235]], width: 1.4 },
    { id: '+606', regions: ['overview', 'dc600'], pts: [[390.5, 190], [390.5, 235]], width: 1.4 },
    { id: '+615', regions: ['overview', 'dc600'], pts: [[341.7, 243.5], [341.7, 259.7]], width: 1.45 },
    { id: '+615', regions: ['overview', 'dc600'], pts: [[341.7, 264.0], [341.7, 286.1]], width: 1.45 },
    { id: '-615', regions: ['overview', 'dc600'], pts: [[353.3, 243.5], [353.3, 259.7]], width: 1.45 },
    { id: '-615', regions: ['overview', 'dc600'], pts: [[353.3, 264.0], [353.3, 286.1]], width: 1.45 },
    { id: '+616', regions: ['overview', 'dc600'], pts: [[390.5, 243.5], [390.5, 259.7]], width: 1.45 },
    { id: '+616', regions: ['overview', 'dc600'], pts: [[390.5, 264.0], [390.5, 286.1]], width: 1.45 },
    { id: '-616', regions: ['overview', 'dc600'], pts: [[402.1, 243.5], [402.1, 259.7]], width: 1.45 },
    { id: '-616', regions: ['overview', 'dc600'], pts: [[402.1, 264.0], [402.1, 286.1]], width: 1.45 },

    // AC380V 逆变输出干线
    { id: 'U1', phase: 'u', regions: ['overview', 'dc600', 'ac380'], pts: [[148, 177], [220, 177]], width: 1.55 },
    { id: 'V1', phase: 'v', regions: ['overview', 'dc600', 'ac380'], pts: [[148, 184], [220, 184]], width: 1.55 },
    { id: 'W1', phase: 'w', regions: ['overview', 'dc600', 'ac380'], pts: [[148, 191], [220, 191]], width: 1.55 },
    { id: 'U2', phase: 'u', regions: ['overview', 'dc600', 'ac380'], pts: [[148, 242], [220, 242]], width: 1.55 },
    { id: 'V2', phase: 'v', regions: ['overview', 'dc600', 'ac380'], pts: [[148, 249], [220, 249]], width: 1.55 },
    { id: 'W2', phase: 'w', regions: ['overview', 'dc600', 'ac380'], pts: [[148, 256], [220, 256]], width: 1.55 },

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

    // AC220V 三相四线零线网 (1C-3D)
    { id: 'U3', regions: ['overview', 'ac_neutral'], pts: [[158, 290], [224, 290]], width: 1.5 },
    { id: 'V3', regions: ['overview', 'ac_neutral'], pts: [[158, 296], [224, 296]], width: 1.5 },
    { id: 'W3', regions: ['overview', 'ac_neutral'], pts: [[158, 302], [224, 302]], width: 1.5 },
    { id: 'N3', regions: ['overview', 'ac_neutral'], pts: [[158, 308], [224, 308]], width: 1.9 },
    { id: 'U210', regions: ['overview', 'ac_neutral'], pts: [[172, 417], [220, 417]], width: 1.45 },
    { id: 'N210', regions: ['overview', 'ac_neutral'], pts: [[172, 422], [220, 422]], width: 1.45 },
    { id: 'U212', regions: ['overview', 'ac_neutral'], pts: [[190, 456], [242, 456]], width: 1.45 },
    { id: 'N212', regions: ['overview', 'ac_neutral'], pts: [[190, 462], [242, 462]], width: 1.45 },
    { id: 'U7', regions: ['overview', 'ac_neutral'], pts: [[176, 478], [234, 478]], width: 1.45 },
    { id: 'N7', regions: ['overview', 'ac_neutral'], pts: [[176, 490], [234, 490]], width: 1.75 },
    { id: 'U34', phase: 'u', regions: ['overview', 'ac380', 'ac_neutral'], pts: [[176, 510], [242, 510]], width: 1.45 },
    { id: 'V34', phase: 'v', regions: ['overview', 'ac380', 'ac_neutral'], pts: [[176, 516], [242, 516]], width: 1.45 },
    { id: 'W34', phase: 'w', regions: ['overview', 'ac380', 'ac_neutral'], pts: [[176, 522], [242, 522]], width: 1.45 },
    { id: 'U31', phase: 'u', regions: ['overview', 'ac_neutral'], pts: [[176, 538], [242, 538]], width: 1.35 },
    { id: 'V31', phase: 'v', regions: ['overview', 'ac_neutral'], pts: [[176, 544], [242, 544]], width: 1.35 },
    { id: 'W31', phase: 'w', regions: ['overview', 'ac_neutral'], pts: [[176, 550], [242, 550]], width: 1.35 },
    { id: 'N31', regions: ['overview', 'ac_neutral'], pts: [[176, 556], [242, 556]], width: 1.75 },
    { id: 'U32', phase: 'u', regions: ['overview', 'ac_neutral'], pts: [[176, 567], [242, 567]], width: 1.35 },
    { id: 'V32', phase: 'v', regions: ['overview', 'ac_neutral'], pts: [[176, 573], [242, 573]], width: 1.35 },
    { id: 'W32', phase: 'w', regions: ['overview', 'ac_neutral'], pts: [[176, 579], [242, 579]], width: 1.35 },
    { id: 'N32', regions: ['overview', 'ac_neutral'], pts: [[176, 585], [242, 585]], width: 1.75 },

    // DC110V 控制与互锁 (4A-6B)
    { id: '+111A', regions: ['overview', 'dc110_ctrl'], pts: [[472, 95], [500, 95]], width: 1.55 },
    { id: '540', regions: ['overview', 'dc110_ctrl'], pts: [[522, 95], [552, 95]], width: 1.5 },
    { id: '+191', regions: ['overview', 'dc110_ctrl'], pts: [[552, 95], [582, 95]], width: 1.5 },
    { id: '541', regions: ['overview', 'dc110_ctrl'], pts: [[522, 114], [552, 114]], width: 1.5 },
    { id: '+192', regions: ['overview', 'dc110_ctrl'], pts: [[552, 114], [582, 114]], width: 1.5 },
    { id: '+141', regions: ['overview', 'dc110_ctrl'], pts: [[490, 148.2], [520, 148.2]], width: 1.5 },
    { id: '198A', regions: ['overview', 'dc110_ctrl'], pts: [[562, 148.2], [586, 148.2]], width: 1.55 },
    { id: '+112', regions: ['overview', 'dc110_ctrl'], pts: [[645, 76], [685, 76]], width: 1.7 },
    { id: '-112', regions: ['overview', 'dc110_ctrl'], pts: [[645, 99.6], [656, 99.6]], width: 1.7 },
    { id: '+151', regions: ['overview', 'dc110_ctrl'], pts: [[682, 230], [702, 230]], width: 1.55 },
    { id: '+152', regions: ['overview', 'dc110_ctrl'], pts: [[682, 247], [702, 247]], width: 1.55 },

    // DY1 电源 (FU16 → DC110V → ±24V / ±12V / AGND) — 精确对齐 PDF 矢量线
    { id: '+111', regions: ['overview', 'dc24', 'dc12'], pts: [[622, 290.8], [635.8, 290.8]], width: 1.35 },
    { id: '+114', regions: ['overview', 'dc24', 'dc12'], pts: [[643.4, 290.8], [656.0, 290.8]], width: 1.35 },
    { id: '-111', regions: ['overview', 'dc24', 'dc12'], pts: [[622, 296.1], [656.0, 296.1]], width: 1.35 },
    { id: '+24V', regions: ['overview', 'dc24'], pts: [[693.8, 290.8], [705, 290.8]], width: 1.5 },
    { id: '-24V', regions: ['overview', 'dc24'], pts: [[693.8, 296.1], [705, 296.1]], width: 1.5 },
    { id: '+12V', regions: ['overview', 'dc12'], pts: [[667.3, 305.6], [667.3, 312.5]], width: 1.45 },
    { id: '-12V', regions: ['overview', 'dc12'], pts: [[674.0, 305.6], [674.0, 312.5]], width: 1.45 },
    { id: 'AGND', regions: ['overview', 'dc12'], pts: [[674.0, 305.6], [681.3, 308.4], [681.3, 312.5]], width: 1.45 },

    // Row E: DC110V 母线分段与负载配电 (1E-8E)
    { id: '+110', regions: ['overview', 'dc110_load'], pts: [[68, 618.9], [112, 618.9]], width: 1.9 },
    { id: '-110', regions: ['overview', 'dc110_load'], pts: [[68, 670.9], [112, 670.9]], width: 1.9 },
    { id: '+142', regions: ['overview', 'dc110_load'], pts: [[124, 618.9], [230, 618.9]], width: 1.85 },
    { id: '+121', regions: ['overview', 'dc110_load'], pts: [[242, 618.9], [672, 618.9]], width: 1.95 },
    { id: '+113', regions: ['overview', 'dc110_load'], pts: [[104, 644.3], [232, 644.3]], width: 1.75 },
    { id: '+111', regions: ['overview', 'dc110_load'], pts: [[243, 631.2], [276, 631.2]], width: 1.85 },
    { id: '-111', regions: ['overview', 'dc110_load'], pts: [[124, 670.9], [250, 670.9]], width: 1.85 },
    { id: '-111', regions: ['overview', 'dc110_load'], pts: [[264, 683.3], [678.6, 683.3]], width: 1.45 },
    { id: '+130', regions: ['overview', 'dc110_load'], pts: [[263, 656], [263, 692]], width: 1.45 },
    { id: '+135', regions: ['overview', 'dc110_load'], pts: [[276, 656], [276, 692]], width: 1.45 },
    { id: '+101', regions: ['overview', 'dc110_load'], pts: [[297, 656], [297, 692]], width: 1.45 },
    { id: '+103', regions: ['overview', 'dc110_load'], pts: [[315, 656], [315, 692]], width: 1.45 },
    { id: '+136', regions: ['overview', 'dc110_load'], pts: [[335, 656], [335, 692]], width: 1.4 },
    { id: '+122', regions: ['overview', 'dc110_load'], pts: [[358, 656], [358, 692]], width: 1.4 },
    { id: '+140', regions: ['overview', 'dc110_load'], pts: [[373, 661], [373, 692]], width: 1.45 },
    { id: '+129', regions: ['overview', 'dc110_load'], pts: [[389, 667], [389, 692]], width: 1.4 },
    { id: '+189', regions: ['overview', 'dc110_load'], pts: [[417, 656], [417, 692]], width: 1.4 },
    { id: '+132', regions: ['overview', 'dc110_load'], pts: [[622, 664], [622, 692]], width: 1.4 },
    { id: '+131', regions: ['overview', 'dc110_load'], pts: [[647, 650], [647, 692]], width: 1.4 },
    { id: '+143', regions: ['overview', 'dc110_load'], pts: [[675, 653], [675, 692]], width: 1.4 },
    { id: '+117A', regions: ['overview', 'dc110_load'], pts: [[950, 648], [950, 692]], width: 1.4 },

    // DC48V (5E-8E)
    { id: '+148', regions: ['overview', 'dc110_load', 'dc48'], pts: [[780, 598], [801.6, 598]], width: 1.55 },
    { id: '+48V1', regions: ['overview', 'dc110_load', 'dc48'], pts: [[848.0, 598], [916, 598]], width: 1.65 },
    { id: '-48V', regions: ['overview', 'dc110_load', 'dc48'], pts: [[848.0, 604], [910, 604]], width: 1.55 },
    { id: '+158', regions: ['overview', 'dc110_load', 'dc48'], pts: [[781, 639], [800.2, 639]], width: 1.55 },
    { id: '+48V3', regions: ['overview', 'dc110_load', 'dc48'], pts: [[849.0, 639], [900, 639]], width: 1.65 },
    { id: '-48V1', regions: ['overview', 'dc110_load', 'dc48'], pts: [[849.0, 645], [895, 645]], width: 1.55 }
  ];

  // === 空调机组1 全7条支路完整三相 (U/V/W) 竖向导线 (精确对齐 PDF) ===
  // Q11 进出线 (U1/V1/W1 -> Q11 -> M14上段)
  add3PhaseVert(CAD_WIRES, [551.4, 556.9, 562.2], 188.3, 204.4, 'U1', 'q11', 1.2, ['U1', 'V1', 'W1']);
  add3PhaseVert(CAD_WIRES, [551.4, 556.9, 562.2], 209.2, 235.6, 'U1', 'q11', 1.2, ['U1', 'V1', 'W1']);
  // DR12 (Q14 -> KM19 -> DR12: U19/V19/W19)
  add3PhaseVert(CAD_WIRES, [439.1, 443.4, 447.7], [218.7, 224.1, 229.5], 243.8, 'U1', 'q11', 1.15, ['U1', 'V1', 'W1']);
  add3PhaseVert(CAD_WIRES, [439.1, 443.4, 447.7], 247.1, 265.0, 'U19', 'dr12', 1.15);
  add3PhaseVert(CAD_WIRES, [439.1, 443.4, 447.7], 268.4, 285.0, 'U19', 'dr12', 1.15);
  // DR11 (Q13 -> KM18 -> DR11: U18/V18/W18)
  add3PhaseVert(CAD_WIRES, [460.3, 464.7, 469.0], [218.7, 224.1, 229.5], 243.8, 'U1', 'q11', 1.15, ['U1', 'V1', 'W1']);
  add3PhaseVert(CAD_WIRES, [460.3, 464.7, 469.0], 247.1, 265.0, 'U18', 'dr11', 1.15);
  add3PhaseVert(CAD_WIRES, [460.3, 464.7, 469.0], 268.4, 285.0, 'U18', 'dr11', 1.15);
  // M17 (KM17 -> FA17 -> M17: U17/V17/W17)
  add3PhaseVert(CAD_WIRES, [484.1, 489.4, 494.8], [218.7, 224.1, 229.5], 242.8, 'U1', 'q11', 1.15, ['U1', 'V1', 'W1']);
  add3PhaseVert(CAD_WIRES, [484.1, 489.4, 494.8], 247.0, 284.2, 'U17', 'm17', 1.2);
  // M16 (KM16 -> FA16 -> M16: U16/V16/W16 独立可设缺相!)
  add3PhaseVert(CAD_WIRES, [511.2, 516.6, 522.0], [218.7, 224.1, 229.5], 242.8, 'U1', 'q11', 1.15, ['U1', 'V1', 'W1']);
  add3PhaseVert(CAD_WIRES, [511.2, 516.6, 522.0], 246.9, 284.2, 'U16', 'm16', 1.25, ['U16', 'V16', 'W16']);
  // M14 (KM14 -> FR14 -> M14: U14/V14/W14)
  add3PhaseVert(CAD_WIRES, [551.4, 556.9, 562.2], 240.1, 284.2, 'U14', 'm14', 1.2);
  // M12 (KM12 -> FR12 -> M12: U12/V12/W12)
  add3PhaseVert(CAD_WIRES, [579.0, 584.4, 589.8], [218.7, 224.1, 229.5], 235.6, 'U1', 'q11', 1.15, ['U1', 'V1', 'W1']);
  add3PhaseVert(CAD_WIRES, [579.0, 584.4, 589.8], 239.8, 284.2, 'U11', 'm11', 1.15);
  // M11 (KM11 -> FR11 -> M11: U11/V11/W11)
  add3PhaseVert(CAD_WIRES, [598.5, 603.9, 609.2], [218.7, 224.1, 229.5], 235.6, 'U1', 'q11', 1.15, ['U1', 'V1', 'W1']);
  add3PhaseVert(CAD_WIRES, [598.5, 603.9, 609.2], 239.8, 284.2, 'U11', 'm11', 1.15);

  // === 空调机组2 全7条支路完整三相 (U/V/W) 竖向导线 (精确对齐 PDF) ===
  // Q21 进出线 (U2/V2/W2 -> Q21 -> M24上段)
  add3PhaseVert(CAD_WIRES, [601.1, 606.5, 611.9], 323.8, 344.5, 'U2', 'q21', 1.2, ['U2', 'V2', 'W2']);
  add3PhaseVert(CAD_WIRES, [601.1, 606.5, 611.9], 349.4, 375.8, 'U2', 'q21', 1.2, ['U2', 'V2', 'W2']);
  // DR22 (Q24 -> KM29 -> DR22: U29/V29/W29)
  add3PhaseVert(CAD_WIRES, [488.4, 492.7, 497.0], [358.9, 364.3, 369.6], 384.1, 'U2', 'q21', 1.15, ['U2', 'V2', 'W2']);
  add3PhaseVert(CAD_WIRES, [488.4, 492.7, 497.0], 387.4, 405.3, 'U29', 'dr22', 1.15);
  add3PhaseVert(CAD_WIRES, [488.4, 492.7, 497.0], 408.6, 425.1, 'U29', 'dr22', 1.15);
  // DR21 (Q23 -> KM28 -> DR21: U28/V28/W28)
  add3PhaseVert(CAD_WIRES, [509.6, 513.9, 518.3], [358.9, 364.3, 369.6], 384.1, 'U2', 'q21', 1.15, ['U2', 'V2', 'W2']);
  add3PhaseVert(CAD_WIRES, [509.6, 513.9, 518.3], 387.4, 405.3, 'U28', 'dr21', 1.15);
  add3PhaseVert(CAD_WIRES, [509.6, 513.9, 518.3], 408.6, 425.1, 'U28', 'dr21', 1.15);
  // M27 (KM27 -> FA27 -> M27: U27/V27/W27)
  add3PhaseVert(CAD_WIRES, [533.3, 538.7, 544.1], [358.9, 364.3, 369.6], 383.1, 'U2', 'q21', 1.15, ['U2', 'V2', 'W2']);
  add3PhaseVert(CAD_WIRES, [533.3, 538.7, 544.1], 387.2, 424.5, 'U27', 'm27', 1.2);
  // M26 (KM26 -> FA26 -> M26: U26/V26/W26)
  add3PhaseVert(CAD_WIRES, [560.5, 565.9, 571.3], [358.9, 364.3, 369.6], 383.1, 'U2', 'q21', 1.15, ['U2', 'V2', 'W2']);
  add3PhaseVert(CAD_WIRES, [560.5, 565.9, 571.3], 387.1, 424.5, 'U26', 'm26', 1.25);
  // M24 (KM24 -> FR24 -> M24: U24/V24/W24) — 完整补全!
  add3PhaseVert(CAD_WIRES, [601.1, 606.5, 611.9], 380.3, 424.5, 'U2', 'm24', 1.2);
  // M22 (KM22 -> FR22 -> M22: U22/V22/W22) — 完整补全!
  add3PhaseVert(CAD_WIRES, [628.7, 634.0, 639.5], [358.9, 364.3, 369.6], 375.8, 'U2', 'q21', 1.15, ['U2', 'V2', 'W2']);
  add3PhaseVert(CAD_WIRES, [628.7, 634.0, 639.5], 379.9, 424.5, 'U2', 'm21', 1.15);
  // M21 (KM21 -> FR21 -> M21: U21/V21/W21) — 完整补全!
  add3PhaseVert(CAD_WIRES, [648.2, 653.5, 658.9], [358.9, 364.3, 369.6], 375.8, 'U2', 'q21', 1.15, ['U2', 'V2', 'W2']);
  add3PhaseVert(CAD_WIRES, [648.2, 653.5, 658.9], 379.9, 424.5, 'U2', 'm21', 1.15);

  // 可点击断路器/熔断器热区 (紧贴开关触头本体，配合透明细框，绝不遮挡原图文字!)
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
    { id: 'Q4', x: 638, y: 87, w: 14, h: 29, regions: ['overview', 'dc110_ctrl'] },
    { id: 'Q41', x: 686, y: 160.1, w: 12, h: 6, regions: ['overview', 'dc110_ctrl'] },
    { id: 'Q42', x: 686, y: 180.7, w: 12, h: 6, regions: ['overview', 'dc110_ctrl'] },
    { id: 'FU16', x: 639.6, y: 290.8, w: 7.6, h: 4.0, regions: ['overview', 'dc24', 'dc12'] },
    // Row E
    { id: 'Q30', x: 118, y: 618, w: 11, h: 7, regions: ['overview', 'dc110_load'] },
    { id: 'Q44', x: 99, y: 632, w: 8, h: 12, regions: ['overview', 'dc110_load'] },
    { id: 'Q20', x: 118, y: 671, w: 11, h: 7, regions: ['overview', 'dc110_load'] },
    { id: 'Q19', x: 237, y: 631, w: 11, h: 7, regions: ['overview', 'dc110_load'] },
    { id: 'Q36', x: 263, y: 651, w: 8, h: 9, regions: ['overview', 'dc110_load'] },
    { id: 'Q35', x: 276, y: 651, w: 8, h: 9, regions: ['overview', 'dc110_load'] },
    { id: 'Q9', x: 297, y: 651, w: 8, h: 9, regions: ['overview', 'dc110_load'] },
    { id: 'Q10', x: 315, y: 651, w: 8, h: 9, regions: ['overview', 'dc110_load'] },
    { id: 'Q45', x: 335, y: 651, w: 8, h: 9, regions: ['overview', 'dc110_load'] },
    { id: 'Q37', x: 358, y: 651, w: 8, h: 9, regions: ['overview', 'dc110_load'] },
    { id: 'Q38', x: 373, y: 656, w: 8, h: 9, regions: ['overview', 'dc110_load'] },
    { id: 'Q29', x: 389, y: 662, w: 8, h: 9, regions: ['overview', 'dc110_load'] },
    { id: 'Q89', x: 417, y: 651, w: 8, h: 9, regions: ['overview', 'dc110_load'] },
    { id: 'FU12', x: 471.2, y: 652, w: 5.5, h: 11, regions: ['overview', 'dc110_load'] },
    { id: 'FU18', x: 543.2, y: 656, w: 5.5, h: 11, regions: ['overview', 'dc110_load'] },
    { id: 'Q32', x: 621.8, y: 659, w: 8, h: 9, regions: ['overview', 'dc110_load'] },
    { id: 'Q31', x: 647, y: 645, w: 8, h: 9, regions: ['overview', 'dc110_load'] },
    { id: 'Q43', x: 674.5, y: 648, w: 8, h: 9, regions: ['overview', 'dc110_load'] },
    { id: 'FU15', x: 774, y: 598, w: 12, h: 5, regions: ['overview', 'dc110_load', 'dc48'] },
    { id: 'FU11', x: 867, y: 598, w: 12, h: 5, regions: ['overview', 'dc110_load', 'dc48'] },
    { id: 'FU24', x: 775, y: 639, w: 12, h: 5, regions: ['overview', 'dc110_load', 'dc48'] },
    { id: 'FU25', x: 867, y: 639, w: 12, h: 5, regions: ['overview', 'dc110_load', 'dc48'] },
    { id: 'Q12', x: 950, y: 642, w: 8, h: 11, regions: ['overview', 'dc110_load'] }
  ];

  // 动态发光/可点击器件状态覆盖层 (精确贴合 PDF 矩形框，零文字遮挡)
  var CAD_COMPONENTS = [
    { id: 'KM1', wireId: 'KM1_COIL', x: 332, y: 64, w: 18, h: 24, kind: 'relay', regions: ['overview', 'dc600'] },
    { id: 'KM2', wireId: 'KM2_NC', x: 332, y: 98, w: 18, h: 24, kind: 'relay', regions: ['overview', 'dc600'] },
    { id: 'FU5_FUSE', wireId: 'FU5_FUSE', x: 268.5, y: 55.5, w: 5, h: 11, kind: 'fuse', label: 'FU5', regions: ['overview', 'dc600', 'dc12'] },
    { id: 'FU6_FUSE', wireId: 'FU6_FUSE', x: 268.5, y: 94.5, w: 5, h: 11, kind: 'fuse', label: 'FU6', regions: ['overview', 'dc600', 'dc12'] },
    { id: 'VD0_DIODE', wireId: 'VD0_DIODE', x: 544.5, y: 144.2, w: 8, h: 8, kind: 'fuse', label: 'VD0', regions: ['overview', 'dc110_ctrl'] },
    { id: 'JYJC', wireId: '200', x: 382, y: 84, w: 34, h: 36, kind: 'jyjc', regions: ['overview', 'dc600'] },
    { id: 'DR15', wireId: 'DR15_INSUL', x: 334, y: 294, w: 26, h: 21.5, kind: 'heater', label: 'DR15', regions: ['overview', 'dc600'] },
    { id: 'DR16', wireId: 'DR16_INSUL', x: 383, y: 294, w: 26, h: 21.5, kind: 'heater', label: 'DR16', regions: ['overview', 'dc600'] },
    { id: 'NBQ1', x: 104, y: 166, w: 22, h: 56, kind: 'nbq1', regions: ['overview', 'dc600', 'ac380'] },
    { id: 'NBQ2', x: 104, y: 228, w: 22, h: 56, kind: 'nbq2', regions: ['overview', 'dc600', 'ac380'] },
    { id: 'CDQ', x: 112, y: 335, w: 62, h: 48, kind: 'cdq', regions: ['overview', 'dc600', 'ac_neutral'] },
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
    { id: 'HL6', x: 818.8, y: 520.2, kind: 'lamp', regions: ['overview', 'dc110_ctrl'] }
  ];

  // 可点击万用表蓝点测点 (精确对齐原版 CAD 关键端子)
  var CAD_PROBES = [
    { id: '+600', x: 365, y: 68, label: '+600', regions: ['overview', 'dc600'] },
    { id: '-600', x: 365, y: 82, label: '-600', regions: ['overview', 'dc600'] },
    { id: '+615', x: 341.7, y: 274, label: '+615', regions: ['dc600'] },
    { id: '+616', x: 390.5, y: 274, label: '+616', regions: ['dc600'] },
    { id: 'U3', x: 205, y: 290, label: 'U3', regions: ['ac_neutral'] },
    { id: 'V3', x: 205, y: 296, label: 'V3', regions: ['ac_neutral'] },
    { id: 'W3', x: 205, y: 302, label: 'W3', regions: ['ac_neutral'] },
    { id: 'N3', x: 205, y: 308, label: 'N3', regions: ['overview', 'ac_neutral'] },
    { id: 'N7', x: 200, y: 490, label: 'N7', regions: ['ac_neutral'] },
    { id: 'U34', x: 200, y: 510, label: 'U34', regions: ['ac380', 'ac_neutral'] },
    { id: 'U212', x: 215, y: 456, label: 'U212', regions: ['ac_neutral'] },
    { id: 'N212', x: 215, y: 462, label: 'N212', regions: ['ac_neutral'] },
    { id: 'U16', x: 511.2, y: 276, label: 'U16', regions: ['ac380'] },
    { id: '198A', x: 572, y: 148.2, label: '198A', regions: ['dc110_ctrl'] },
    { id: '+191', x: 562, y: 95, label: '+191', regions: ['dc110_ctrl'] },
    { id: '+112', x: 668, y: 76, label: '+112', regions: ['dc110_ctrl'] },
    { id: '-112', x: 650, y: 99.6, label: '-112', regions: ['dc110_ctrl'] },
    { id: '+110', x: 86, y: 618.9, label: '+110', regions: ['dc110_load'] },
    { id: '-110', x: 86, y: 670.9, label: '-110', regions: ['dc110_load'] },
    { id: '+121', x: 350, y: 618.9, label: '+121', regions: ['dc110_load'] },
    { id: '+113', x: 185, y: 644.3, label: '+113', regions: ['dc110_load'] },
    { id: '+111', x: 264, y: 631.2, label: '+111', regions: ['dc110_load'] },
    { id: '-111', x: 185, y: 670.9, label: '-111', regions: ['overview', 'dc110_load'] },
    { id: '+48V1', x: 894, y: 598, label: '+48V1', regions: ['dc110_load', 'dc48'] },
    { id: '-48V', x: 894, y: 604, label: '-48V', regions: ['dc48'] },
    { id: '+48V3', x: 894, y: 639, label: '+48V3', regions: ['dc110_load', 'dc48'] },
    { id: '-48V1', x: 894, y: 645, label: '-48V1', regions: ['dc48'] },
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
