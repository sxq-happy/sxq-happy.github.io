/**
 * TKDG-1T2-29(硬座) 交互式电路与空调机电仿真系统 — 主控制器 (纯净仿真版，无猜题模块)
 */
(function () {
  'use strict';

  var data = window.TKDG.data;
  var engine = window.TKDG.engine;
  var renderer = window.TKDG.renderer;

  var state = engine.createDefaultState();
  state._probes = { a: 'N3', b: 'PE' };

  var currentView = 'overview';
  var currentPreset = 'normal';
  var cadMode = true;
  var cadLightPaper = false;
  var hideMarkers = false; // 轻量开关: 仅隐藏原理图上的红色断口标记，方便自行拿万用表查线
  var probeClickMode = false;
  var probeNext = 'a';
  var dmmMode = 'V'; // 'V' | 'R'
  var showAllBreakers = true;
  var activeBkVoltage = 'all';
  var locateFlashTimer = null;
  var tempSimTimer = null;
  var activeWireId = null;
  var activeWireFilter = 'all';
  var wireSearchText = '';

  var LOAD_VIEW_WIRES = {
    '+110': 1, '-110': 1, '+142': 1, '+121': 1, '+113': 1,
    '+101': 1, '-101': 1, '+102': 1, '+103': 1, '-103': 1, '+104': 1,
    '+108': 1, '+130': 1, '+131': 1, '+132': 1, '+135': 1, '+136': 1,
    '+140': 1, '-140': 1, '+143': 1, '+189': 1, '-189': 1,
    '+122': 1, '+129': 1, '+117A': 1,
    FU15_FUSE: 1, FU24_FUSE: 1, FU12_FUSE: 1, BK_Q19_TRIP: 1,
    FU9_FUSE: 1, FU10_FUSE: 1, FU41_FUSE: 1, VD3_DIODE: 1
  };
  var HVAC_UNIT2_CYCLE_WIRES = {
    HVAC_LP3_LEAK: 1, HVAC_HP3_DIRTY: 1, HVAC_FILTER3_CLOG: 1,
    HVAC_LP4_LEAK: 1, HVAC_HP4_DIRTY: 1, HVAC_FILTER4_CLOG: 1, HVAC_HP4_SW: 1,
    HVAC_EVAP2_DIRTY: 1, HVAC_EVAP_REV2: 1, HVAC_COND_REV2: 1,
    HVAC_FT23_OT: 1, HVAC_FT24_OT: 1,
    FP21_SW: 1, FR21_NC: 1, FR22_NC: 1, FR24_NC: 1, FA26_NC: 1, FA27_NC: 1, KM24_COIL: 1
  };
  var HVAC_PLC_MECH = { KM26_MAIN_U: 1 };

  function getPrimaryViewForWire(w) {
    if (!w) return 'overview';
    if (w.type === 'sensor_fault') {
      if (['JK1_FAULT', 'JK2_FAULT', 'JK11_FAULT', 'JK12_FAULT', 'JK8_FAULT', 'JK3_FAULT'].indexOf(w.id) > -1) return 'dc600';
      if (['JK6_FAULT', 'JK7_FAULT', 'JK9_FAULT', 'JK10_FAULT'].indexOf(w.id) > -1) return 'ac380';
      return 'dc110_load';
    }
    if (['KA10_COIL', 'KA20_COIL'].indexOf(w.id) > -1) return 'dc110_ctrl';
    if (['KM11_COIL', 'KM12_COIL', 'KM14_COIL', 'KM21_COIL', 'KM22_COIL', 'KM24_COIL'].indexOf(w.id) > -1) return 'dc24';
    if (['FU7_FUSE', 'FU8_FUSE', 'FU35_FUSE', 'FU36_FUSE', 'FU37_FUSE', 'FU38_FUSE', 'FU1_FUSE', 'FU2_FUSE'].indexOf(w.id) > -1) return 'dc600';
    if (['FU20_FUSE', 'FU21_FUSE', 'FU22_FUSE', 'FU23_FUSE'].indexOf(w.id) > -1) return 'ac380';
    if (['FU13_FUSE', 'FU14_FUSE', 'FU18_FUSE', 'DC110_LEAK'].indexOf(w.id) > -1) return 'dc110_load';
    if (w.id === 'FU16_FUSE') return 'dc24';
    if (w.id.indexOf('KA3_') === 0 || w.id.indexOf('KA4_') === 0 || w.id === 'KM1_NC' || w.id === 'KA10_AUX' || w.id === 'KA20_AUX') return 'dc110_ctrl';
    if (w.id === 'KM3_MAIN' || w.id === 'KM4_MAIN' || w.id === 'KM5_MAIN' || w.id === 'KM6_MAIN' || w.id === 'KM7_MAIN') return 'dc110_load';
    if (w.id === 'KM8_MAIN' || w.id === 'KM9_MAIN' || w.id === 'KM1_MAIN' || w.id === 'KM2_MAIN') return 'dc600';
    if (HVAC_UNIT2_CYCLE_WIRES[w.id]) return 'hvac_cycle2';
    if (HVAC_PLC_MECH[w.id]) return 'ac380';
    if (w.type === 'hvac_mech' || w.id === 'FP11_SW') return 'hvac_cycle';
    if (w.system === 'dc600' || w.id === '200') return 'dc600';
    if (w.system === 'dc48') return 'dc48';
    if (w.system === 'dc12') return 'dc12';
    if (w.system === 'ac_neutral' || w.id === 'U2' || w.id === 'V2' || w.id === 'W2' || w.id === 'FU22_FUSE') return 'ac_neutral';
    if (w.system === 'plc') return 'dc24';
    if (w.system === 'hvac' || w.id === 'U1' || w.id === 'V1' || w.id === 'W1' || w.id === 'FU20_FUSE') return 'ac380';
    if (w.system === 'dc110') {
      return LOAD_VIEW_WIRES[w.id] ? 'dc110_load' : 'dc110_ctrl';
    }
    return 'overview';
  }

  var LOCATE_ALIAS = {
    BK_Q1_NEG: { bk: 'Q1' },
    BK_Q4_NEG: { bk: 'Q4' },
    BK_Q5_HIGHR: { bk: 'Q5' },
    BK_Q11_PH: { bk: 'Q11' },
    BK_Q19_TRIP: { bk: 'Q19' },
    FU1_FUSE: { bk: 'FU1' },
    FU2_FUSE: { bk: 'FU2' },
    FU13_FUSE: { bk: 'FU13' },
    FU14_FUSE: { bk: 'FU14' },
    FU16_FUSE: { bk: 'FU16' },
    FU18_FUSE: { bk: 'FU18' },
    FU15_FUSE: { bk: 'FU15' },
    FU24_FUSE: { bk: 'FU24' },
    FU11_FUSE: { bk: 'FU11' },
    FU25_FUSE: { bk: 'FU25' },
    FU12_FUSE: { bk: 'FU12' },
    DC110_LEAK: { wire: 'JK13_FAULT' },
    DR15_OPEN: { wire: 'DR15_INSUL' },
    DR16_OPEN: { wire: 'DR16_INSUL' },
    KM1_MAIN_STUCK: { wire: 'KM1_MAIN' },
    FP11_SW: { wire: 'HVAC_HP1_DIRTY' },
    FP21_SW: { wire: 'HVAC_HP3_DIRTY' },
    HVAC_HP2_SW: { wire: 'HVAC_HP2_DIRTY' },
    HVAC_HP4_SW: { wire: 'HVAC_HP4_DIRTY' }
  };

  function locateWire(wireId) {
    var w = data.WIRE_MAP[wireId];
    if (!w) return;
    currentView = getPrimaryViewForWire(w);
    resetView();
    renderTopbar();
    renderSchematic();
    if (locateFlashTimer) {
      window.clearTimeout(locateFlashTimer);
      locateFlashTimer = null;
    }
    var targets = document.querySelectorAll('#schematic-svg [data-wire-id="' + wireId.replace(/"/g, '\\"') + '"]');
    if ((!targets || targets.length === 0) && LOCATE_ALIAS[wireId]) {
      var al = LOCATE_ALIAS[wireId];
      targets = al.bk
        ? document.querySelectorAll('#schematic-svg [data-breaker-id="' + al.bk + '"]')
        : document.querySelectorAll('#schematic-svg [data-wire-id="' + al.wire + '"]');
    }
    targets.forEach(function (el) { el.classList.add('wire-locate-flash'); });
    locateFlashTimer = window.setTimeout(function () {
      document.querySelectorAll('#schematic-svg .wire-locate-flash').forEach(function (el) {
        el.classList.remove('wire-locate-flash');
      });
      locateFlashTimer = null;
    }, 2200);
  }

  function isComponentFaultWire(w) {
    return !!(w && !w.contactMode && !w.faultProfile && w.type !== 'sensor_fault' && (w.type === 'breaker_fault' || w.type === 'contactor_fault' || w.type === 'hvac_mech'));
  }

  function updateNextProbeBtn() {
    var btn = $('dmm-next-probe');
    if (btn) btn.textContent = probeNext === 'a' ? '点蓝点→红笔(+)' : '点蓝点→黑笔(-)';
  }

  var pan = { x: 0, y: 0, scale: 1 };
  var dragging = false;
  var dragStart = { x: 0, y: 0, px: 0, py: 0 };
  var latestResult = null;

  function $(id) { return document.getElementById(id); }

  function toggleTempSim() {
    var btn = $('btn-temp-sim');
    if (tempSimTimer) {
      window.clearInterval(tempSimTimer);
      tempSimTimer = null;
      btn.classList.remove('active');
      btn.textContent = '▶ 启动车温动态演进 (观察1.5℃阶梯切换)';
      return;
    }
    btn.classList.add('active');
    btn.textContent = '⏸ 停止车温动态演进';
    tempSimTimer = window.setInterval(function () {
      if (!latestResult) return;
      var supply = latestResult.refrigeration.supplyTempC;
      var cur = state.controls.indoorTemp;
      var delta = (supply - cur) * 0.06;
      if (Math.abs(delta) < 0.05) delta = 0;
      var next = Math.max(0, Math.min(40, Math.round((cur + delta) * 2) / 2));
      if (next !== cur) {
        state.controls.indoorTemp = next;
        renderAll();
      }
    }, 900);
  }

  function applyPreset(presetId) {
    var p = data.PRESETS.find(function (x) { return x.id === presetId; });
    if (!p) return;
    currentPreset = p.id;
    state = engine.createDefaultState();
    state._probes = { a: 'N3', b: 'PE' };
    if (p.controls) {
      Object.keys(p.controls).forEach(function (k) { state.controls[k] = p.controls[k]; });
    }
    if (p.faults) {
      Object.keys(p.faults).forEach(function (k) { state.faults[k] = Object.assign({}, p.faults[k]); });
    }
    if (p.id === 'open_N3' || p.id === 'highr_N3' || p.id === 'open_N7' || p.id === 'short_U212') {
      currentView = 'ac_neutral';
      state._probes = p.id === 'open_N7' ? { a: 'N7', b: 'PE' } : { a: 'V3', b: 'N3' };
    } else if (p.id === 'open_neg111' || p.id === 'open_neg112' || p.id === 'open_198A') {
      currentView = 'dc110_ctrl';
      state._probes = p.id === 'open_neg111' ? { a: '-111', b: 'PE' } : (p.id === 'open_neg112' ? { a: '-112', b: 'PE' } : { a: '198A', b: '-111' });
    } else if (p.id === 'open_U16') {
      currentView = 'ac380';
      state._probes = { a: 'U16', b: 'PE' };
    } else if (p.id === 'open_neg24' || p.id === 'open_pt100') {
      currentView = 'dc24';
      state._probes = p.id === 'open_pt100' ? { a: 'PT100_WA', b: 'PE' } : { a: '+24V', b: '-24V' };
    } else if (p.id === 'ground_600' || p.id === 'dr15_insul_heat' || p.id === 'dr15_open_heat') {
      currentView = 'dc600';
      state._probes = p.id === 'ground_600' ? { a: '+600', b: 'PE' } : { a: '+615', b: 'PE' };
    } else if (p.id === 'hvac_leak1' || p.id === 'hvac_cond_fault' || p.id === 'hvac_ft13_heat' || p.id === 'env_hot_49' || p.id === 'env_cold_n25') {
      currentView = 'hvac_cycle';
      state._probes = p.id === 'hvac_ft13_heat' ? { a: '63', b: '64' } : { a: '187', b: '189' };
    } else {
      currentView = 'overview';
    }
    resetView();
    renderAll();
  }

  function exportReport() {
    var r = latestResult;
    var fKeys = Object.keys(state.faults).filter(function (k) { return state.faults[k] && state.faults[k].type !== 'normal'; });
    var lines = [
      '=== 综合控制柜电路故障仿真报告 ===',
      '车厢/车号: ' + String(r.vehicle.carNo).padStart(2, '0') + '车 / ' + r.vehicle.carCode + ' (SA1自动优先 ' + (r.vehicle.preferLine === 2 ? 'II路' : 'I路') + ')',
      'DC600V母线: ' + r.dc600.busV.toFixed(0) + 'V (' + r.dc600.sourceLabel + ') | DC600V漏流: ' + r.dc600.leakCurrentMa.toFixed(1) + 'mA',
      'DC110V母线: ' + r.dc110.voltage.toFixed(1) + 'V | DC110V漏流: ' + r.dc110.leakCurrentMa.toFixed(1) + 'mA',
      'AC三相相电压: U=' + r.acNeutral.vU.toFixed(1) + 'V, V=' + r.acNeutral.vV.toFixed(1) + 'V, W=' + r.acNeutral.vW.toFixed(1) + 'V, VN偏移=' + r.acNeutral.vNMag.toFixed(1) + 'V',
      '车外环境温度: ' + r.refrigeration.ambientTemp + '℃ | 静态平衡压力: ' + r.refrigeration.staticPressureMPa.toFixed(2) + 'MPa | 压机电流基准: ' + r.refrigeration.ratedCompA.toFixed(1) + 'A',
      '空调工况: ' + r.plc.hvacLabel + ' | 1号机组(KLD-29) HP1=' + r.refrigeration.sys1.hpMPa.toFixed(2) + 'MPa LP1=' + r.refrigeration.sys1.lpMPa.toFixed(2) + 'MPa 出风=' + r.refrigeration.supplyTempC.toFixed(1) + '℃ | 2号机组 HP3=' + r.refrigeration2.sys1.hpMPa.toFixed(2) + 'MPa LP3=' + r.refrigeration2.sys1.lpMPa.toFixed(2) + 'MPa 出风=' + r.refrigeration2.supplyTempC.toFixed(1) + '℃',
      '注入故障(' + fKeys.length + '处): ' + (fKeys.length ? fKeys.join(', ') : '无'),
      '告警详情:'
    ];
    if (r.alarms.length === 0) lines.push('  - 系统正常');
    else r.alarms.forEach(function (a) { lines.push('  - [' + a.level + '] ' + a.title + '：' + a.detail); });
    var text = lines.join('\n');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        var btn = $('btn-export');
        btn.textContent = '✓ 已复制';
        window.setTimeout(function () { btn.textContent = '导出报告'; }, 1500);
      }).catch(function () { window.prompt('复制以下故障报告：', text); });
    } else {
      window.prompt('复制以下故障报告：', text);
    }
  }

  function resetView() {
    pan = { x: 0, y: 0, scale: 1 };
    updateSvgTransform();
  }

  function updateSvgTransform() {
    var inner = $('svg-inner');
    if (inner) {
      inner.setAttribute('transform', 'translate(' + pan.x.toFixed(1) + ',' + pan.y.toFixed(1) + ') scale(' + pan.scale.toFixed(3) + ')');
    }
    var fitBtn = $('btn-zoom-fit');
    if (fitBtn) {
      fitBtn.textContent = Math.abs(pan.scale - 1) < 0.02 ? '还原' : (Math.round(pan.scale * 100) + '% 还原');
    }
  }

  function renderAll() {
    latestResult = engine.solve(state);
    renderTopbar();
    renderLeftControls();
    renderSchematic();
    renderRightDiagnostics();
    renderMultimeter();
    renderWireDirectory();
  }

  function renderTopbar() {
    var count = Object.keys(state.faults).filter(function (k) {
      return state.faults[k] && state.faults[k].type !== 'normal';
    }).length;
    var pill = $('fault-count-pill');
    if (hideMarkers) {
      pill.textContent = '标记已隐藏 (可自行查线)';
      pill.classList.add('has-fault');
    } else if (count > 0) {
      pill.textContent = '已注入 ' + count + ' 处故障';
      pill.classList.add('has-fault');
    } else {
      pill.textContent = '系统正常 (0 故障)';
      pill.classList.remove('has-fault');
    }
    $('preset-select').value = currentPreset;
    $('btn-hide-markers').classList.toggle('active', hideMarkers);
    $('btn-hide-markers').textContent = hideMarkers ? '显示标记' : '隐藏标记';
    var cadBtn = $('btn-cad-mode');
    if (cadBtn) {
      cadBtn.classList.toggle('active', cadMode);
      cadBtn.textContent = cadMode ? '原图模式' : '简图模式';
    }
    var cadThemeBtn = $('btn-cad-theme');
    if (cadThemeBtn) {
      cadThemeBtn.classList.toggle('active', cadLightPaper);
      cadThemeBtn.textContent = cadLightPaper ? '白底原图' : '暗底蓝图';
      cadThemeBtn.style.display = (cadMode && currentView !== 'hvac_cycle' && currentView !== 'hvac_cycle2') ? '' : 'none';
    }
    $('wire-total-count').textContent = data.WIRES.length;

    var viewFaultCounts = {};
    if (!hideMarkers) {
      Object.keys(state.faults).forEach(function (k) {
        if (state.faults[k] && state.faults[k].type !== 'normal') {
          var v = getPrimaryViewForWire(data.WIRE_MAP[k]);
          viewFaultCounts[v] = (viewFaultCounts[v] || 0) + 1;
        }
      });
    }
    document.querySelectorAll('.view-tab').forEach(function (btn) {
      var v = btn.dataset.view;
      btn.classList.toggle('active', v === currentView);
      var oldBadge = btn.querySelector('.tab-badge');
      if (oldBadge) oldBadge.remove();
      var cnt = viewFaultCounts[v] || 0;
      if (cnt > 0) {
        var b = document.createElement('span');
        b.className = 'tab-badge';
        b.textContent = String(cnt);
        btn.appendChild(b);
      }
    });
  }

  function renderLeftControls() {
    var r = latestResult;
    var hlDefs = [
      ['HL1', 'I路电源'], ['HL2', 'II路电源'], ['HL3', '空调机组'],
      ['HL4', '变换箱'], ['HL5', '绝缘故障'], ['HL6', '单相逆变']
    ];
    $('hl-grid').innerHTML = hlDefs.map(function (d) {
      var st = r.hl[d[0]];
      return '<div class="hl-item">'
        + '<div class="hl-lamp ' + st + '"></div>'
        + '<div class="hl-code">' + d[0] + '</div>'
        + '<div class="hl-name">' + d[1] + '</div>'
        + '</div>';
    }).join('');

    var hmi = $('hmi-screen');
    hmi.classList.toggle('offline', !r.plc.alive);
    if (!r.plc.alive) {
      hmi.innerHTML = '<div class="hmi-full" style="text-align:center;padding:8px 0;font-weight:700;">— HMI 黑屏 / PLC1·PLC2 失电离线 —</div>';
    } else {
      var veh = r.vehicle || { carNo: 1, carCode: '351415', preferLine: 1 };
      hmi.innerHTML =
        '<div class="hmi-full hmi-kv"><span>车厢/号</span><b>' + String(veh.carNo).padStart(2, '0') + '车·' + veh.carCode + ' (' + (veh.preferLine === 2 ? '偶→II路' : '奇→I路') + ')</b></div>'
        + '<div class="hmi-kv"><span>DC600V</span><b>' + r.dc600.busV.toFixed(0) + 'V</b></div>'
        + '<div class="hmi-kv"><span>DC110V</span><b>' + r.dc110.voltage.toFixed(1) + 'V</b></div>'
        + '<div class="hmi-kv ' + (r.dc600.leakCurrentMa >= 100 ? 'bad' : '') + '"><span>600漏流</span><b>' + r.dc600.leakCurrentMa.toFixed(1) + 'mA</b></div>'
        + '<div class="hmi-kv ' + (r.dc110.leakCurrentMa >= 20 ? 'bad' : '') + '"><span>110漏流</span><b>' + r.dc110.leakCurrentMa.toFixed(1) + 'mA</b></div>'
        + '<div class="hmi-kv ' + (r.acNeutral.vU > 253 || r.acNeutral.vU < 187 ? 'bad' : '') + '"><span>AC-U</span><b>' + r.acNeutral.vU.toFixed(1) + 'V</b></div>'
        + '<div class="hmi-kv ' + (r.acNeutral.vV > 253 || r.acNeutral.vV < 187 ? 'bad' : '') + '"><span>AC-V</span><b>' + r.acNeutral.vV.toFixed(1) + 'V</b></div>'
        + '<div class="hmi-kv ' + (r.acNeutral.vW > 253 || r.acNeutral.vW < 187 ? 'bad' : '') + '"><span>AC-W</span><b>' + r.acNeutral.vW.toFixed(1) + 'V</b></div>'
        + '<div class="hmi-kv ' + (r.acNeutral.vNMag > 25 ? 'bad' : '') + '"><span>VN偏移</span><b>' + r.acNeutral.vNMag.toFixed(1) + 'V</b></div>'
        + '<div class="hmi-kv ' + (r.acNeutral.iN > 10 ? 'warn' : '') + '"><span>零流IN</span><b>' + r.acNeutral.iN.toFixed(1) + 'A</b></div>'
        + '<div class="hmi-kv ' + (r.hvac.comp11Fault ? 'bad' : '') + '"><span>M16电流</span><b>' + r.hvac.comp11Current.toFixed(1) + 'A</b></div>'
        + '<div class="hmi-kv ' + ((r.refrigeration.envHpTrip || r.refrigeration.envLpTrip) ? 'bad' : '') + '"><span>车外温度</span><b>' + r.refrigeration.ambientTemp + '℃</b></div>'
        + '<div class="hmi-full hmi-kv ' + (!r.plc.pt100Ok ? 'warn' : '') + '"><span>空调工况</span><b>' + r.plc.hvacLabel + '</b></div>';
    }
    var selCarNo = $('sel-carNo');
    if (selCarNo) selCarNo.value = String((r.vehicle && r.vehicle.carNo) || 1);
    var inpCarCode = $('inp-carCode');
    if (inpCarCode && document.activeElement !== inpCarCode) inpCarCode.value = (r.vehicle && r.vehicle.carCode) || '351415';
    var pBadge = $('car-parity-badge');
    if (pBadge) {
      var isEven = ((r.vehicle && r.vehicle.carNo) || 1) % 2 === 0;
      pBadge.textContent = isEven ? '偶→II路' : '奇→I路';
      pBadge.classList.toggle('even', isEven);
    }

    document.querySelectorAll('[data-sa1]').forEach(function (b) { b.classList.toggle('active', b.dataset.sa1 === state.controls.sa1); });
    document.querySelectorAll('[data-sa2]').forEach(function (b) { b.classList.toggle('active', b.dataset.sa2 === state.controls.sa2); });
    document.querySelectorAll('[data-sa3]').forEach(function (b) { b.classList.toggle('active', b.dataset.sa3 === (state.controls.sa3 || 'line1')); });
    document.querySelectorAll('[data-sa4]').forEach(function (b) { b.classList.toggle('active', b.dataset.sa4 === state.controls.sa4); });
    $('pb-sb1').classList.toggle('active', !!state.controls.sb1);
    $('pb-sb2').classList.toggle('active', !!state.controls.sb2);
    $('pb-sb3').classList.toggle('active', !!state.controls.sb3);
    $('pb-sb5').classList.toggle('active', !!state.controls.sb5);
    $('pb-pfj').classList.toggle('active', !!state.controls.pfjEnabled);

    $('val-vLine1').textContent = state.controls.vLine1 + 'V';
    $('val-vLine2').textContent = state.controls.vLine2 + 'V';
    $('val-indoorTemp').textContent = state.controls.indoorTemp.toFixed(1).replace(/\.0$/, '') + '℃';
    $('val-setTemp').textContent = state.controls.setTemp.toFixed(1).replace(/\.0$/, '') + '℃';
    $('val-ambientTemp').textContent = state.controls.ambientTemp + '℃';
    $('val-battV').textContent = state.controls.battVoltage + 'V';
    $('val-loadU').textContent = state.controls.loadU + 'W';
    $('val-loadV').textContent = state.controls.loadV + 'W';
    $('val-loadW').textContent = state.controls.loadW + 'W';
    $('sl-vLine1').value = state.controls.vLine1;
    $('sl-vLine2').value = state.controls.vLine2;
    $('sl-indoorTemp').value = state.controls.indoorTemp;
    $('sl-setTemp').value = state.controls.setTemp;
    $('sl-ambientTemp').value = state.controls.ambientTemp;
    document.querySelectorAll('[data-amb]').forEach(function (b) {
      b.classList.toggle('active', Number(b.dataset.amb) === state.controls.ambientTemp);
    });
    $('sl-battV').value = state.controls.battVoltage;
    $('sl-loadU').value = state.controls.loadU;
    $('sl-loadV').value = state.controls.loadV;
    $('sl-loadW').value = state.controls.loadW;

    var groups = data.BREAKER_GROUPS || [];
    var fuseMeta = data.FUSE_SWITCH_META || {};
    var totalCount = groups.reduce(function (acc, g) { return acc + g.items.length; }, 0);
    var expBtn = $('btn-bk-expand');
    if (expBtn) expBtn.textContent = showAllBreakers ? ('收起分类(' + totalCount + ')') : ('按电压分类(' + totalCount + ')');
    var vf = $('bk-vfilter');
    if (vf) {
      vf.style.display = showAllBreakers ? 'flex' : 'none';
      vf.querySelectorAll('.bk-vchip').forEach(function (ch) {
        ch.classList.toggle('active', ch.dataset.bkv === activeBkVoltage);
      });
    }
    var bkContainer = $('breaker-grid');
    if (!showAllBreakers) {
      bkContainer.innerHTML = '';
      bkContainer.style.display = 'none';
    } else {
      bkContainer.style.display = 'flex';
      bkContainer.innerHTML = groups.filter(function (g) {
        return activeBkVoltage === 'all' || g.id === activeBkVoltage;
      }).map(function (g) {
        var btns = g.items.map(function (id) {
          var def = data.BREAKERS[id];
          if (def) {
            var b = state.breakers[id];
            var trip = !!r.effectiveBreakers[id];
            var isFuse = id.indexOf('FU') === 0;
            var cls = 'bk-btn' + (isFuse ? ' is-fuse' : '') + (trip ? ' tripped' : (!b.closed ? ' off' : ''));
            return '<button type="button" class="' + cls + '" data-bk="' + id + '" title="' + def.name + (isFuse ? ' [熔断器]' : ' [断路器]') + ' (点击合分/复位)">'
              + '<b>' + id + '</b>'
              + '<span>' + (trip ? '跳闸!' : (b.closed ? '合' : '分')) + ' ' + def.rating + '</span>'
              + '</button>';
          }
          var fm = fuseMeta[id];
          if (fm) {
            var fOpen = state.faults[fm.wireId] && state.faults[fm.wireId].type === 'open';
            var fCls = 'bk-btn is-fuse' + (fOpen ? ' tripped' : '');
            return '<button type="button" class="' + fCls + '" data-fuse-wire="' + fm.wireId + '" title="' + fm.name + ' [采样熔断器] (点击熔断/恢复)">'
              + '<b>' + id + '</b>'
              + '<span>' + (fOpen ? '断!' : '合') + ' ' + fm.rating + '</span>'
              + '</button>';
          }
          return '';
        }).join('');
        var bkViewMap = { dc600: 'dc600', ac380: 'ac380', ac220: 'ac_neutral', dc110_ctrl: 'dc110_ctrl', dc110_load: 'dc110_load', dc48: 'dc48', dc24_12: 'dc24' };
        var gv = bkViewMap[g.id] || 'overview';
        return '<div class="bk-group">'
          + '<div class="bk-group-hdr" data-bk-view="' + gv + '" style="border-left-color:' + g.color + '" title="点击跳转至该电压等级原理图">'
          + '<span class="bk-group-lbl" style="color:' + g.color + '">' + g.label + '</span>'
          + '<span class="bk-group-sub">' + g.sub + '</span>'
          + '<span class="bk-group-cnt">' + g.items.length + '</span>'
          + '</div>'
          + '<div class="bk-group-grid">' + btns + '</div>'
          + (g.note ? '<div class="bk-group-note">' + g.note + '</div>' : '')
          + '</div>';
      }).join('');
    }
  }

  function renderSchematic() {
    var out = renderer.renderView(currentView, state, latestResult, {
      blindMode: hideMarkers,
      cadMode: cadMode,
      cadLightPaper: cadLightPaper
    });
    var svg = $('schematic-svg');
    svg.setAttribute('viewBox', out.vb);
    svg.innerHTML = '<g id="svg-inner" transform="translate(' + pan.x.toFixed(1) + ',' + pan.y.toFixed(1) + ') scale(' + pan.scale.toFixed(3) + ')">' + out.svg + '</g>';
    $('svg-viewport').classList.toggle('probe-mode', probeClickMode);
  }

  function renderRightDiagnostics() {
    var r = latestResult;
    var an = r.acNeutral;
    $('phasor-wrap').innerHTML = renderer.renderPhasorSVG(an);

    var pClass = function (v) { return v > 253 ? 'over' : (v < 187 && an.sourceOk ? 'under' : ''); };
    $('phase-metrics').innerHTML =
      '<div class="pm-box ' + pClass(an.vU) + '"><div class="pm-k">U相电压</div><div class="pm-v">' + an.vU.toFixed(1) + 'V</div></div>'
      + '<div class="pm-box ' + pClass(an.vV) + '"><div class="pm-k">V相电压</div><div class="pm-v">' + an.vV.toFixed(1) + 'V</div></div>'
      + '<div class="pm-box ' + pClass(an.vW) + '"><div class="pm-k">W相电压</div><div class="pm-v">' + an.vW.toFixed(1) + 'V</div></div>'
      + '<div class="pm-box ' + (an.vNMag > 25 ? 'over' : '') + '"><div class="pm-k">零点VN</div><div class="pm-v">' + an.vNMag.toFixed(1) + 'V</div></div>';

    // 轻量隐藏标记模式：只隐藏故障列表与答案指引文字，保留万用表与矢量图
    $('card-active-faults').style.display = hideMarkers ? 'none' : 'block';
    $('card-alarms').style.display = hideMarkers ? 'none' : 'block';
    $('card-affected').style.display = hideMarkers ? 'none' : 'block';
    if (hideMarkers) return;

    var fKeys = Object.keys(state.faults).filter(function (k) { return state.faults[k] && state.faults[k].type !== 'normal'; });
    var clearBtn = $('btn-clear-faults');
    if (clearBtn) clearBtn.style.display = fKeys.length > 0 ? 'inline-flex' : 'none';
    if (fKeys.length === 0) {
      $('active-fault-list').innerHTML = '<div style="color:var(--text-muted);font-size:11px;">当前未注入故障。可直接点击原理图上的任意导线/器件，或在下方列表中选择线号、空开、触点或制冷故障。</div>';
    } else {
      var mapName = {
        open: '断线/故障', high_r: '虚接', ground: '接地', short: '短路',
        overheat: '过热保护', overcurrent: '过流过载保护', unbalance: '三相不平衡', phase_loss: '缺相保护',
        undercharge: '制冷剂加少', overcharge: '制冷剂加多',
        half_clog: '半堵塞', dust_light: '轻微灰尘', dust_mid: '中度灰尘', dust_heavy: '重度全堵'
      };
      $('active-fault-list').innerHTML = fKeys.map(function (k) {
        var f = state.faults[k];
        var w = data.WIRE_MAP[k] || { label: k, name: k };
        var detail = (mapName[f.type] || f.type) + (f.type === 'high_r' ? ' (' + (f.resistance || 100) + 'Ω)' : '');
        if (w.type === 'sensor_fault') {
          var sMap = { open: '本体/断线', high_r: '虚接 (' + (f.resistance || 100) + 'Ω)', ground: '±12V断电', short: '短路/满偏' };
          detail = sMap[f.type] || detail;
        } else if (w.faultProfile === 'fuse' && f.type === 'open') {
          detail = '熔芯熔断';
        } else if (w.faultProfile === 'coil' && f.type === 'open') {
          detail = '线圈断路/烧毁';
        } else if (w.faultProfile === 'fan_reverse' && f.type === 'open') {
          detail = '风机反转';
        } else if (w.faultProfile === 'refrigerant' && f.type === 'open') {
          detail = '铜管漏点泄漏';
        } else if (w.faultProfile === 'filter_drier' && f.type === 'open') {
          detail = '全堵塞/冰堵';
        } else if ((w.faultProfile === 'condenser_dust' || w.faultProfile === 'evaporator_dust') && f.type === 'open') {
          detail = '重度灰尘全堵';
        } else if (w.contactMode) {
          var cMap = { open: '断路/甩线', high_r: '虚接 (' + (f.resistance || 100) + 'Ω)', short: '短路/粘连' };
          detail = cMap[f.type] || detail;
        }
        return '<div class="af-item">'
          + '<div class="af-txt"><b>' + w.label + '</b> ' + w.name + ' — ' + detail + '</div>'
          + '<div class="af-actions">'
          + '<button type="button" class="wd-loc-btn" data-loc-wire="' + k + '">定位</button>'
          + '<button type="button" class="btn sm ok" data-clear-wire="' + k + '">恢复</button>'
          + '</div>'
          + '</div>';
      }).join('');
    }

    if (r.alarms.length === 0) {
      $('alarm-list').innerHTML = '<div class="alarm-item ok"><div class="alarm-title">✓ 全柜运行正常</div><div class="alarm-detail">DC600V、AC380V/220V 三相四线（VN≈' + an.vNMag.toFixed(1) + 'V）、DC110V 控制、PLC1/PLC2 与空调双制冷循环均正常。</div></div>';
    } else {
      $('alarm-list').innerHTML = r.alarms.map(function (a) {
        return '<div class="alarm-item ' + a.level + '">'
          + '<div class="alarm-title"><span>' + a.title + '</span><span class="alarm-zone">' + (a.zone ? '图幅 ' + a.zone : '') + '</span></div>'
          + '<div class="alarm-detail">' + a.detail + '</div>'
          + (a.advice ? '<div class="alarm-advice">排故建议：' + a.advice + '</div>' : '')
          + '</div>';
      }).join('');
    }

    if (r.affected.length === 0) {
      $('aff-body').innerHTML = '<tr><td colspan="3" style="color:var(--text-muted);text-align:center;">无受影响器件</td></tr>';
    } else {
      $('aff-body').innerHTML = r.affected.map(function (item) {
        return '<tr><td class="mono">' + item.id + '</td><td>' + item.name + '</td><td><span class="aff-badge ' + item.severity + '">' + item.state + '</span></td></tr>';
      }).join('');
    }
  }

  function renderWireDirectory() {
    var q = wireSearchText.trim().toLowerCase();
    var list = data.WIRES.filter(function (w) {
      if (activeWireFilter !== 'all' && w.type !== activeWireFilter) return false;
      if (!q) return true;
      return w.label.toLowerCase().indexOf(q) > -1 || w.name.toLowerCase().indexOf(q) > -1 || w.zone.toLowerCase().indexOf(q) > -1;
    });
    $('wire-dir-list').innerHTML = list.map(function (w) {
      var st = latestResult.wireStatus[w.id];
      var faulted = !hideMarkers && st && st.fault !== 'normal';
      var rightTxt = hideMarkers ? w.zone : (st ? st.voltageLabel : '');
      return '<div class="wd-item ' + (faulted ? 'faulted' : '') + '" data-dir-wire="' + w.id + '">'
        + '<span class="wd-code" style="color:' + (faulted ? '#fca5a5' : data.WIRE_CATEGORIES[w.type].color) + '">' + w.label + '</span>'
        + '<span class="wd-name" title="' + w.name + '">' + w.name + '</span>'
        + '<span class="wd-state">' + rightTxt + '</span>'
        + '<button type="button" class="wd-loc-btn" data-loc-wire="' + w.id + '" title="跳转并在原理图高亮定位">定位</button>'
        + '</div>';
    }).join('');
  }

  function renderMultimeter() {
    var selA = $('dmm-probe-a');
    var selB = $('dmm-probe-b');
    var keys = Object.keys(latestResult.testPoints);
    if (selA.options.length !== keys.length) {
      var opts = keys.map(function (k) {
        return '<option value="' + k + '">' + latestResult.testPoints[k].label + '</option>';
      }).join('');
      selA.innerHTML = opts;
      selB.innerHTML = opts;
    }
    selA.value = state._probes.a;
    selB.value = state._probes.b;

    $('dmm-mode-v').classList.toggle('active', dmmMode === 'V');
    $('dmm-mode-r').classList.toggle('active', dmmMode === 'R');

    var m = dmmMode === 'R'
      ? engine.measureResistance(state, latestResult, state._probes.a, state._probes.b, hideMarkers)
      : engine.measure(latestResult, state._probes.a, state._probes.b, hideMarkers);

    $('dmm-reading').textContent = m.text;
    $('dmm-mode').textContent = (dmmMode === 'R' ? 'RESISTANCE Ω' : m.mode + ' VOLTAGE') + '  (' + state._probes.a + ' ↔ ' + state._probes.b + ')';
    $('dmm-note').textContent = m.note;
    updateNextProbeBtn();
  }

  var activeHeaterUnit = null; // 'DR15' | 'DR16' | null

  var FAULT_PROFILES = {
    thermal_relay: {
      title: '热保护器 / 触点故障：',
      modes: [
        { mode: 'normal', cls: '', title: '恢复正常', sub: '热保护与触点均正常' },
        { mode: 'overheat', cls: 'fm-open', title: '🔥 过热保护', sub: '绕组/本体过热(>125℃)跳闸' },
        { mode: 'overcurrent', cls: 'fm-open', title: '⚡ 过流过载保护', sub: '电机过载超整定值跳闸' },
        { mode: 'unbalance', cls: 'fm-high_r', title: '⚖ 三相电流不平衡', sub: '三相不平衡度超限保护动作' },
        { mode: 'phase_loss', cls: 'fm-ground', title: '⊘ 缺相保护', sub: '缺相电流放大1.73×跳闸' },
        { mode: 'open', cls: 'fm-open', title: '✕ 触点断路/甩线', sub: '常闭触点断开或控制线脱落' },
        { mode: 'high_r', cls: 'fm-high_r', title: '⚡ 触点虚接(高阻)', sub: '接触氧化电阻大，压降发热' },
        { mode: 'short', cls: 'fm-short', title: '⚠ 短路/保护失效', sub: '触点粘连短接，失去热保护', full: true }
      ]
    },
    refrigerant: {
      title: '制冷铜管与充注量：',
      modes: [
        { mode: 'normal', cls: '', title: '恢复正常', sub: '铜管密封良好、充注量标准' },
        { mode: 'open', cls: 'fm-open', title: '💧 铜管漏点泄漏', sub: '低压跌至0.14MPa，跳LP保护' },
        { mode: 'undercharge', cls: 'fm-high_r', title: '↓ 制冷剂加少(不足)', sub: '高低压偏低、电流小、冷量不足' },
        { mode: 'overcharge', cls: 'fm-short', title: '↑ 制冷剂加多(过量)', sub: '高压与电流双升，易跳HP保护' }
      ]
    },
    filter_drier: {
      title: '干燥过滤器故障：',
      modes: [
        { mode: 'normal', cls: '', title: '恢复正常', sub: '过滤干燥畅通无压降异常' },
        { mode: 'half_clog', cls: 'fm-high_r', title: '◐ 半堵塞', sub: '高压略升、低压偏低、温差结露' },
        { mode: 'open', cls: 'fm-open', title: '● 全堵塞 / 冰堵', sub: '低压骤降至0.13MPa，跳LP停机' }
      ]
    },
    condenser_dust: {
      title: '冷凝器灰尘脏堵分级：',
      modes: [
        { mode: 'normal', cls: '', title: '恢复正常', sub: '翅片清洁、散热正常' },
        { mode: 'dust_light', cls: 'fm-high_r', title: '░ 轻微灰尘', sub: '高压略升，压机电流约+8%' },
        { mode: 'dust_mid', cls: 'fm-high_r', title: '▒ 中度灰尘', sub: '高压显著升，电流约+18%' },
        { mode: 'open', cls: 'fm-open', title: '█ 重度灰尘全堵', sub: '高压≥3.02MPa，跳HP保护!' }
      ]
    },
    evaporator_dust: {
      title: '蒸发器灰尘脏堵分级：',
      modes: [
        { mode: 'normal', cls: '', title: '恢复正常', sub: '翅片清洁、风量充足' },
        { mode: 'dust_light', cls: 'fm-high_r', title: '░ 轻微灰尘', sub: '低压与电流略降，冷量轻减' },
        { mode: 'dust_mid', cls: 'fm-high_r', title: '▒ 中度灰尘', sub: '低压明显偏低，易结霜' },
        { mode: 'open', cls: 'fm-open', title: '█ 重度灰尘全堵', sub: '制冷跳LP，制暖跳70±5℃超温!' }
      ]
    },
    fan_reverse: {
      title: '风机反转故障：',
      modes: [
        { mode: 'normal', cls: '', title: '恢复正转', sub: '三相相序正确、风向正常' },
        { mode: 'open', cls: 'fm-open', title: '↺ 注入风机反转', sub: '冷凝反转跳HP / 蒸发反转跳LP或70±5℃' }
      ]
    },
    fuse: {
      title: '熔断器故障：',
      modes: [
        { mode: 'normal', cls: '', title: '恢复正常', sub: '熔芯导通完好' },
        { mode: 'open', cls: 'fm-open', title: '⚡ 熔芯熔断 (开路)', sub: '切断该支路或采样回路' }
      ]
    },
    coil: {
      title: '接触器/继电器线圈：',
      modes: [
        { mode: 'normal', cls: '', title: '恢复正常', sub: '线圈励磁可靠' },
        { mode: 'open', cls: 'fm-open', title: '⚡ 线圈断路/烧毁', sub: 'KA10/20→HL1/2橙灯；KM11~22→HL3橙灯' }
      ]
    },
    dc110_leak: {
      title: 'DC110V 绝缘漏电：',
      modes: [
        { mode: 'normal', cls: '', title: '恢复绝缘正常', sub: '漏电流恢复 <2mA' },
        { mode: 'open', cls: 'fm-open', title: '⚡ 注入DC110V漏电', sub: '漏流升至68.5mA，JK13/TLMK告警' }
      ]
    }
  };

  function renderModalModes(modes, activeMode) {
    var grid = $('wm-mode-grid');
    grid.innerHTML = modes.map(function (m) {
      return '<button type="button" class="fm-btn ' + (m.cls || '') + (m.mode === activeMode ? ' active' : '') + '" data-mode="' + m.mode + '"' + (m.full ? ' style="grid-column:1/-1;"' : '') + '>'
        + '<b>' + m.title + '</b><small>' + m.sub + '</small></button>';
    }).join('');
  }

  function openWireModal(wireId) {
    var w = data.WIRE_MAP[wireId];
    if (!w) return;
    activeWireId = wireId;
    activeHeaterUnit = (wireId === 'DR15_INSUL' || wireId === 'DR15_OPEN') ? 'DR15'
      : ((wireId === 'DR16_INSUL' || wireId === 'DR16_OPEN') ? 'DR16' : null);

    if (activeHeaterUnit) {
      var unitCn = activeHeaterUnit === 'DR15' ? '客室电热I' : '客室电热II';
      var openId = activeHeaterUnit + '_OPEN';
      var insulId = activeHeaterUnit + '_INSUL';
      $('wm-title').textContent = unitCn + ' (' + activeHeaterUnit + ') 加热片故障设置';
      $('wm-meta').innerHTML =
        '<div><b>规格：</b>LT DC600V 300×200/225W ｜ <b>熔断器：</b>Tf 150℃ (RH-R DC600V 1A)</div>'
        + '<div style="margin-top:4px;color:#cbd5e1;">可分别注入加热片烧坏/熔断器开路，或对车体绝缘不良导致 DC600V 漏电（触发 HL5 红灯，断对应空开隔离）。</div>';
      var hMode = (state.faults[insulId] && state.faults[insulId].type !== 'normal') ? 'high_r'
        : ((state.faults[openId] && state.faults[openId].type !== 'normal') ? 'open' : 'normal');
      renderModalModes([
        { mode: 'normal', cls: '', title: '恢复正常', sub: '加热片与绝缘正常' },
        { mode: 'open', cls: 'fm-open', title: '🔥 加热片烧坏 / Tf150℃熔断', sub: '开路不发热，电流归零' },
        { mode: 'high_r', cls: 'fm-high_r', title: '⚡ 加热片绝缘不良 (DC600V漏电)', sub: '漏流 135mA → HL5 红灯，断空开排查', full: true }
      ], hMode);
      $('wm-r-wrap').style.display = 'none';
      $('wire-modal').classList.add('open');
      return;
    }

    var f = state.faults[wireId] || { type: 'normal', resistance: 100 };
    if (w.faultProfile && FAULT_PROFILES[w.faultProfile]) {
      var prof = FAULT_PROFILES[w.faultProfile];
      $('wm-title').textContent = prof.title + w.label;
      $('wm-meta').innerHTML =
        '<div><b>编号：</b>' + w.label + '  ｜  <b>图幅：</b>' + w.zone + '  ｜  <b>类别：</b>' + data.WIRE_CATEGORIES[w.type].label + '</div>'
        + '<div><b>名称：</b>' + w.name + '（' + w.from + ' → ' + w.to + '）</div>'
        + '<div style="margin-top:4px;color:#cbd5e1;">' + w.desc + '</div>';
      renderModalModes(prof.modes, f.type || 'normal');
      $('wm-resistance').value = f.resistance || 100;
      $('wm-r-val').textContent = (f.resistance || 100) + ' Ω';
      $('wm-r-wrap').style.display = (w.faultProfile === 'thermal_relay' && f.type === 'high_r') ? 'block' : 'none';
      $('wire-modal').classList.add('open');
      return;
    }

    if (w.type === 'sensor_fault') {
      $('wm-title').textContent = '设定传感器故障：' + w.label;
      $('wm-meta').innerHTML =
        '<div><b>编号：</b>' + w.label + '  ｜  <b>图幅：</b>' + w.zone + '  ｜  <b>类别：</b>' + data.WIRE_CATEGORIES[w.type].label + '</div>'
        + '<div><b>名称：</b>' + w.name + '（' + w.from + ' → ' + w.to + '）</div>'
        + '<div style="margin-top:4px;color:#cbd5e1;">' + w.desc + '</div>';
      renderModalModes([
        { mode: 'normal', cls: '', title: '恢复正常', sub: '传感器与全部接线完好' },
        { mode: 'open', cls: 'fm-open', title: '✕ 本体故障 / 信号线断开', sub: '霍尔元件损坏或信号线脱落，采集归零' },
        { mode: 'high_r', cls: 'fm-high_r', title: '⚡ 信号/电源线虚接 (高阻)', sub: '接线端子松动氧化，读数漂移/失真' },
        { mode: 'ground', cls: 'fm-ground', title: '⚡ ±12V / AGND 电源线不接', sub: '单支供电或参考地断开，通道失电报警' },
        { mode: 'short', cls: 'fm-short', title: '⚠ 输出短路 / 满量程误报', sub: '输出短路或钳位满偏，触发误报', full: true }
      ], f.type || 'normal');
      $('wm-resistance').value = f.resistance || 100;
      $('wm-r-val').textContent = (f.resistance || 100) + ' Ω';
      updateModalButtons(f.type || 'normal');
      $('wire-modal').classList.add('open');
      return;
    }

    if (w.contactMode) {
      $('wm-title').textContent = '设定触头故障：' + w.label;
      $('wm-meta').innerHTML =
        '<div><b>编号：</b>' + w.label + '  ｜  <b>图幅：</b>' + w.zone + '  ｜  <b>类别：</b>' + data.WIRE_CATEGORIES[w.type].label + '</div>'
        + '<div><b>名称：</b>' + w.name + '（' + w.from + ' → ' + w.to + '）</div>'
        + '<div style="margin-top:4px;color:#cbd5e1;">' + w.desc + '</div>';
      renderModalModes([
        { mode: 'normal', cls: '', title: '恢复正常', sub: '触头动作可靠' },
        { mode: 'open', cls: 'fm-open', title: '✕ 断路 / 甩线', sub: '触头氧化断开或接线脱落，回路不通' },
        { mode: 'high_r', cls: 'fm-high_r', title: '⚡ 虚接 (接触高阻)', sub: '触头烧蚀氧化电阻大，压降发热/拒吸' },
        { mode: 'short', cls: 'fm-short', title: '⚠ 短路 / 触点粘连', sub: '触头烧结粘连或短接，失电不断开', full: true }
      ], f.type || 'normal');
      $('wm-resistance').value = f.resistance || 100;
      $('wm-r-val').textContent = (f.resistance || 100) + ' Ω';
      updateModalButtons(f.type || 'normal');
      $('wire-modal').classList.add('open');
      return;
    }

    var compOnly = isComponentFaultWire(w);
    $('wm-title').textContent = (compOnly ? '注入器件/机械故障：' : '设定导线故障：') + w.label;
    $('wm-meta').innerHTML =
      '<div><b>编号：</b>' + w.label + '  ｜  <b>图幅：</b>' + w.zone + '  ｜  <b>类别：</b>' + data.WIRE_CATEGORIES[w.type].label + '</div>'
      + '<div><b>名称：</b>' + w.name + '（' + w.from + ' → ' + w.to + '）</div>'
      + '<div style="margin-top:4px;color:#cbd5e1;">' + w.desc + '</div>';
    renderModalModes(compOnly ? [
      { mode: 'normal', cls: '', title: '恢复正常', sub: '该器件/触点/机械正常' },
      { mode: 'open', cls: 'fm-open', title: '⚡ 注入此故障', sub: '模拟该器件/触点/机械异常' }
    ] : [
      { mode: 'normal', cls: '', title: '恢复正常', sub: '导线可靠导通' },
      { mode: 'open', cls: 'fm-open', title: '✕ 甩线 (断开)', sub: '模拟脱落、断线、忘接线' },
      { mode: 'high_r', cls: 'fm-high_r', title: '⚡ 虚接 (高阻)', sub: '端子松动、氧化发热' },
      { mode: 'ground', cls: 'fm-ground', title: '⏚ 对地接地', sub: '绝缘破损碰车体地' },
      { mode: 'short', cls: 'fm-short', title: '⚠ 短路 (触发上游保护跳闸)', sub: '模拟相间/正负直接碰线，自动断开上游断路器', full: true }
    ], compOnly && f.type !== 'normal' ? 'open' : (f.type || 'normal'));
    $('wm-resistance').value = f.resistance || 100;
    $('wm-r-val').textContent = (f.resistance || 100) + ' Ω';
    updateModalButtons(compOnly && f.type !== 'normal' ? 'open' : (f.type || 'normal'));
    $('wire-modal').classList.add('open');
  }

  function updateModalButtons(mode) {
    var w = activeWireId ? data.WIRE_MAP[activeWireId] : null;
    var compOnly = isComponentFaultWire(w);
    document.querySelectorAll('.fm-btn').forEach(function (b) {
      b.classList.toggle('active', b.dataset.mode === mode);
    });
    $('wm-r-wrap').style.display = (!activeHeaterUnit && !compOnly && mode === 'high_r') ? 'block' : 'none';
  }

  function applyWireFault(mode) {
    if (!activeWireId) return;
    if (activeHeaterUnit) {
      var openId = activeHeaterUnit + '_OPEN';
      var insulId = activeHeaterUnit + '_INSUL';
      delete state.faults[openId];
      delete state.faults[insulId];
      if (mode === 'open') state.faults[openId] = { type: 'open' };
      else if (mode === 'high_r') state.faults[insulId] = { type: 'open' };
      currentPreset = 'normal';
      renderAll();
      updateModalButtons(mode);
      return;
    }
    if (mode === 'normal') {
      delete state.faults[activeWireId];
    } else if (mode === 'high_r') {
      state.faults[activeWireId] = { type: 'high_r', resistance: Number($('wm-resistance').value) || 100 };
    } else {
      state.faults[activeWireId] = { type: mode };
    }
    currentPreset = 'normal';
    renderAll();
    updateModalButtons(mode);
  }

  function bindEvents() {
    var sel = $('preset-select');
    sel.innerHTML = data.PRESETS.map(function (p) {
      return '<option value="' + p.id + '">[' + p.badge + '] ' + p.name + '</option>';
    }).join('');
    sel.addEventListener('change', function () { applyPreset(sel.value); });

    $('btn-reset').addEventListener('click', function () {
      hideMarkers = false;
      applyPreset('normal');
    });
    $('btn-hide-markers').addEventListener('click', function () {
      hideMarkers = !hideMarkers;
      renderAll();
    });
    $('btn-export').addEventListener('click', exportReport);
    $('btn-temp-sim').addEventListener('click', toggleTempSim);

    $('btn-dmm').addEventListener('click', function () {
      var panel = $('dmm-panel');
      var open = panel.classList.toggle('open');
      $('btn-dmm').classList.toggle('active', open);
      probeClickMode = open;
      $('svg-viewport').classList.toggle('probe-mode', probeClickMode);
    });
    $('dmm-close').addEventListener('click', function () {
      $('dmm-panel').classList.remove('open');
      $('btn-dmm').classList.remove('active');
      probeClickMode = false;
      $('svg-viewport').classList.remove('probe-mode');
    });
    $('dmm-mode-v').addEventListener('click', function () { dmmMode = 'V'; renderMultimeter(); });
    $('dmm-mode-r').addEventListener('click', function () { dmmMode = 'R'; renderMultimeter(); });
    $('dmm-probe-a').addEventListener('change', function () { state._probes.a = this.value; renderMultimeter(); renderSchematic(); });
    $('dmm-probe-b').addEventListener('change', function () { state._probes.b = this.value; renderMultimeter(); renderSchematic(); });
    $('dmm-next-probe').addEventListener('click', function () {
      probeNext = probeNext === 'a' ? 'b' : 'a';
      updateNextProbeBtn();
    });
    $('dmm-swap').addEventListener('click', function () {
      var tmp = state._probes.a;
      state._probes.a = state._probes.b;
      state._probes.b = tmp;
      renderMultimeter();
      renderSchematic();
    });
    $('dmm-gnd').addEventListener('click', function () {
      state._probes.b = 'PE';
      renderMultimeter();
      renderSchematic();
    });

    // 万用表浮窗自由拖动
    var dmmDragging = false;
    var dmmOffset = { x: 0, y: 0 };
    var dmmPanel = $('dmm-panel');
    $('dmm-drag-handle').addEventListener('mousedown', function (e) {
      if (e.target.closest('button')) return;
      dmmDragging = true;
      var rect = dmmPanel.getBoundingClientRect();
      dmmOffset.x = e.clientX - rect.left;
      dmmOffset.y = e.clientY - rect.top;
      dmmPanel.style.left = rect.left + 'px';
      dmmPanel.style.top = rect.top + 'px';
      dmmPanel.style.bottom = 'auto';
    });
    window.addEventListener('mousemove', function (e) {
      if (!dmmDragging) return;
      var maxX = Math.max(0, window.innerWidth - dmmPanel.offsetWidth);
      var maxY = Math.max(0, window.innerHeight - dmmPanel.offsetHeight);
      var nx = Math.max(0, Math.min(maxX, e.clientX - dmmOffset.x));
      var ny = Math.max(0, Math.min(maxY, e.clientY - dmmOffset.y));
      dmmPanel.style.left = nx + 'px';
      dmmPanel.style.top = ny + 'px';
    });
    window.addEventListener('mouseup', function () { dmmDragging = false; });

    $('btn-bk-expand').addEventListener('click', function () {
      showAllBreakers = !showAllBreakers;
      renderLeftControls();
    });
    $('btn-clear-faults').addEventListener('click', function () {
      state.faults = {};
      Object.keys(state.breakers).forEach(function (bk) { state.breakers[bk].tripped = false; });
      currentPreset = 'normal';
      renderAll();
    });

    document.querySelectorAll('.view-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        currentView = btn.dataset.view;
        resetView();
        renderTopbar();
        renderSchematic();
      });
    });

    $('btn-cad-mode').addEventListener('click', function () {
      cadMode = !cadMode;
      resetView();
      renderTopbar();
      renderSchematic();
    });
    $('btn-cad-theme').addEventListener('click', function () {
      cadLightPaper = !cadLightPaper;
      renderTopbar();
      renderSchematic();
    });
    $('btn-zoom-in').addEventListener('click', function () {
      var svg = $('schematic-svg');
      var rect = svg.getBoundingClientRect();
      zoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, 1.3);
    });
    $('btn-zoom-out').addEventListener('click', function () {
      var svg = $('schematic-svg');
      var rect = svg.getBoundingClientRect();
      zoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, 1 / 1.3);
    });
    $('btn-zoom-fit').addEventListener('click', resetView);

    function clientToSvgPt(clientX, clientY) {
      var svg = $('schematic-svg');
      if (!svg || !svg.getScreenCTM) return { x: 0, y: 0 };
      var ctm = svg.getScreenCTM();
      if (!ctm) return { x: 0, y: 0 };
      var pt = svg.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      var p = pt.matrixTransform(ctm.inverse());
      return { x: p.x, y: p.y };
    }

    function zoomAt(clientX, clientY, factor) {
      var p = clientToSvgPt(clientX, clientY);
      var nextScale = Math.max(0.6, Math.min(12, pan.scale * factor));
      var ratio = nextScale / pan.scale;
      pan.x = p.x - (p.x - pan.x) * ratio;
      pan.y = p.y - (p.y - pan.y) * ratio;
      pan.scale = nextScale;
      updateSvgTransform();
    }

    var vp = $('svg-viewport');
    vp.addEventListener('dblclick', function (e) {
      if (e.target.closest('.wire-group') || e.target.closest('.probe-node')) return;
      resetView();
    });
    vp.addEventListener('wheel', function (e) {
      e.preventDefault();
      var factor = e.deltaY < 0 ? 1.18 : 0.85;
      zoomAt(e.clientX, e.clientY, factor);
    }, { passive: false });

    vp.addEventListener('mousedown', function (e) {
      if (e.target.closest('.wire-group') || e.target.closest('.probe-node') || e.target.closest('[data-breaker-id]') || e.target.closest('[data-ctrl-action]')) return;
      dragging = true;
      var sp = clientToSvgPt(e.clientX, e.clientY);
      dragStart = { x: sp.x, y: sp.y, px: pan.x, py: pan.y };
      vp.classList.add('panning');
    });
    window.addEventListener('mousemove', function (e) {
      if (!dragging) return;
      var sp = clientToSvgPt(e.clientX, e.clientY);
      pan.x = dragStart.px + (sp.x - dragStart.x);
      pan.y = dragStart.py + (sp.y - dragStart.y);
      updateSvgTransform();
    });
    window.addEventListener('mouseup', function () {
      dragging = false;
      vp.classList.remove('panning');
    });

    vp.addEventListener('click', function (e) {
      var probeEl = e.target.closest('.probe-node[data-probe-id]');
      if (probeEl) {
        var pid = probeEl.dataset.probeId;
        state._probes[probeNext] = pid;
        probeNext = probeNext === 'a' ? 'b' : 'a';
        if (!$('dmm-panel').classList.contains('open')) {
          $('dmm-panel').classList.add('open');
          $('btn-dmm').classList.add('active');
        }
        renderMultimeter();
        renderSchematic();
        return;
      }
      var bkEl = e.target.closest('[data-breaker-id]');
      if (bkEl) {
        toggleBreaker(bkEl.dataset.breakerId);
        return;
      }
      var ctrlEl = e.target.closest('[data-ctrl-action]');
      if (ctrlEl) {
        var act = ctrlEl.dataset.ctrlAction;
        if (act === 'sb1:toggle') state.controls.sb1 = !state.controls.sb1;
        else if (act === 'sb2:toggle') state.controls.sb2 = !state.controls.sb2;
        else if (act === 'sb3:toggle') state.controls.sb3 = !state.controls.sb3;
        else if (act === 'sb5:toggle') state.controls.sb5 = !state.controls.sb5;
        else if (act === 'sa1:toggle_auto') { state.controls.sa1 = state.controls.sa1 === 'auto' ? 'stop1' : 'auto'; currentPreset = 'normal'; }
        else if (act === 'sa2:toggle_auto') { state.controls.sa2 = state.controls.sa2 === 'auto' ? 'stop' : 'auto'; currentPreset = 'normal'; }
        else if (act.indexOf('sa1:') === 0) { state.controls.sa1 = act.slice(4); currentPreset = 'normal'; }
        else if (act.indexOf('sa2:') === 0) { state.controls.sa2 = act.slice(4); currentPreset = 'normal'; }
        else if (act.indexOf('sa3:') === 0) { state.controls.sa3 = act.slice(4); currentPreset = 'normal'; }
        else if (act.indexOf('sa4:') === 0) { state.controls.sa4 = act.slice(4); currentPreset = 'normal'; }
        renderAll();
        return;
      }
      var wireEl = e.target.closest('.wire-group[data-wire-id]');
      if (wireEl) {
        openWireModal(wireEl.dataset.wireId);
      }
    });

    document.querySelectorAll('[data-sa1]').forEach(function (b) { b.addEventListener('click', function () { state.controls.sa1 = b.dataset.sa1; renderAll(); }); });
    document.querySelectorAll('[data-sa2]').forEach(function (b) { b.addEventListener('click', function () { state.controls.sa2 = b.dataset.sa2; renderAll(); }); });
    document.querySelectorAll('[data-sa3]').forEach(function (b) { b.addEventListener('click', function () { state.controls.sa3 = b.dataset.sa3; renderAll(); }); });
    document.querySelectorAll('[data-sa4]').forEach(function (b) { b.addEventListener('click', function () { state.controls.sa4 = b.dataset.sa4; renderAll(); }); });

    var selCarNo = $('sel-carNo');
    if (selCarNo) selCarNo.addEventListener('change', function () { state.controls.carNo = Number(this.value) || 1; renderAll(); });
    var inpCarCode = $('inp-carCode');
    if (inpCarCode) inpCarCode.addEventListener('input', function () { state.controls.carCode = this.value.trim() || '351415'; renderLeftControls(); });

    $('pb-sb1').addEventListener('click', function () { state.controls.sb1 = !state.controls.sb1; renderAll(); });
    $('pb-sb2').addEventListener('click', function () { state.controls.sb2 = !state.controls.sb2; renderAll(); });
    $('pb-sb3').addEventListener('click', function () { state.controls.sb3 = !state.controls.sb3; renderAll(); });
    $('pb-sb5').addEventListener('click', function () { state.controls.sb5 = !state.controls.sb5; renderAll(); });
    $('pb-pfj').addEventListener('click', function () { state.controls.pfjEnabled = !state.controls.pfjEnabled; renderAll(); });

    ['vLine1', 'vLine2', 'indoorTemp', 'setTemp', 'ambientTemp', 'battVoltage', 'loadU', 'loadV', 'loadW'].forEach(function (key) {
      var elId = key === 'battVoltage' ? 'sl-battV' : 'sl-' + key;
      $(elId).addEventListener('input', function () {
        state.controls[key] = Number(this.value);
        renderAll();
      });
    });
    document.querySelectorAll('[data-amb]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.controls.ambientTemp = Number(btn.dataset.amb);
        renderAll();
      });
    });

    var bkVf = $('bk-vfilter');
    if (bkVf) {
      bkVf.addEventListener('click', function (e) {
        var ch = e.target.closest('.bk-vchip[data-bkv]');
        if (!ch) return;
        activeBkVoltage = ch.dataset.bkv;
        renderLeftControls();
      });
    }
    $('breaker-grid').addEventListener('click', function (e) {
      var hdr = e.target.closest('[data-bk-view]');
      if (hdr) {
        currentView = hdr.dataset.bkView;
        resetView();
        renderTopbar();
        renderSchematic();
        return;
      }
      var fBtn = e.target.closest('[data-fuse-wire]');
      if (fBtn) {
        var wid = fBtn.dataset.fuseWire;
        if (state.faults[wid] && state.faults[wid].type === 'open') delete state.faults[wid];
        else state.faults[wid] = { type: 'open' };
        renderAll();
        return;
      }
      var btn = e.target.closest('[data-bk]');
      if (btn) toggleBreaker(btn.dataset.bk);
    });

    $('active-fault-list').addEventListener('click', function (e) {
      var locBtn = e.target.closest('[data-loc-wire]');
      if (locBtn) {
        locateWire(locBtn.dataset.locWire);
        return;
      }
      var btn = e.target.closest('[data-clear-wire]');
      if (btn) {
        delete state.faults[btn.dataset.clearWire];
        renderAll();
      }
    });

    $('wire-search').addEventListener('input', function () {
      wireSearchText = this.value;
      renderWireDirectory();
    });
    document.querySelectorAll('.wf-chip').forEach(function (c) {
      c.addEventListener('click', function () {
        activeWireFilter = c.dataset.filter;
        document.querySelectorAll('.wf-chip').forEach(function (x) { x.classList.toggle('active', x === c); });
        renderWireDirectory();
      });
    });
    $('wire-dir-list').addEventListener('click', function (e) {
      var locBtn = e.target.closest('[data-loc-wire]');
      if (locBtn) {
        e.stopPropagation();
        locateWire(locBtn.dataset.locWire);
        return;
      }
      var item = e.target.closest('[data-dir-wire]');
      if (item) openWireModal(item.dataset.dirWire);
    });

    $('wm-close').addEventListener('click', function () { $('wire-modal').classList.remove('open'); });
    $('wire-modal').addEventListener('click', function (e) {
      if (e.target === $('wire-modal')) $('wire-modal').classList.remove('open');
    });
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && $('wire-modal').classList.contains('open')) {
        $('wire-modal').classList.remove('open');
      }
    });
    $('wm-mode-grid').addEventListener('click', function (e) {
      var b = e.target.closest('.fm-btn[data-mode]');
      if (b) applyWireFault(b.dataset.mode);
    });
    document.querySelectorAll('[data-r-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var val = Number(btn.dataset.rPreset);
        $('wm-resistance').value = val;
        $('wm-r-val').textContent = val + ' Ω';
        if (activeWireId && state.faults[activeWireId] && state.faults[activeWireId].type === 'high_r') {
          state.faults[activeWireId].resistance = val;
          renderAll();
        }
      });
    });
    $('wm-resistance').addEventListener('input', function () {
      $('wm-r-val').textContent = this.value + ' Ω';
      if (activeWireId && state.faults[activeWireId] && state.faults[activeWireId].type === 'high_r') {
        state.faults[activeWireId].resistance = Number(this.value);
        renderAll();
      }
    });
  }

  function toggleBreaker(id) {
    var b = state.breakers[id];
    if (!b) return;
    if (!hideMarkers && latestResult && latestResult.effectiveBreakers[id]) {
      var shorted = data.WIRES.filter(function (w) { return w.upstream === id && state.faults[w.id] && state.faults[w.id].type === 'short'; });
      shorted.forEach(function (w) { delete state.faults[w.id]; });
      b.tripped = false;
      b.closed = true;
    } else {
      b.closed = !b.closed;
    }
    renderAll();
  }

  window.addEventListener('DOMContentLoaded', function () {
    if (!window.TKDG.CAD_IMG_SRC) {
      var pre = new Image();
      pre.src = 'img/cad-blueprint.png';
    }
    bindEvents();
    renderAll();
  });
})();
