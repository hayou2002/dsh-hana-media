// dsh-hana-media — browser half. 设置面板「多媒体」：按「图片 / 视频」两个板块，
// 各自管理供应商（选协议）、默认模型与默认参数。这些配置供 DSH 模型通过工具调用图片/视频模型使用。
// 顶层只注册 factory；副作用留在 apply()；平铺导出 apply/inject。
window.__ModuleLoader__.load({
  id: 'dsh-hana-media',
  factory: function (require) {
    var module = { exports: {} };
    var exports = module.exports;
    var React = require('react');
    var h = React.createElement;
    var SETTINGS_ID = 'dsh-hana-media';
    var PREFIX = 'api/hana-media';
    var CAPS = [
      { key: 'image', title: '图片' },
      { key: 'video', title: '视频' }
    ];

    function apiGet(p) {
      return fetch(p, { credentials: 'same-origin', cache: 'no-store' }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (b) { if (!r.ok) throw new Error((b && b.error) || ('HTTP ' + r.status)); return b; });
      });
    }
    function apiJson(method, p, body) {
      return fetch(p, { method: method, credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (b) { if (!r.ok) throw new Error((b && b.error) || ('HTTP ' + r.status)); return b; });
      });
    }

    var C = {
      text: 'var(--dsw-alias-label-primary, #1f2328)',
      secondary: 'var(--dsw-alias-label-secondary, #55606b)',
      tertiary: 'var(--dsw-alias-label-tertiary, #6b7280)',
      border1: 'var(--dsw-alias-border-l1, #eef0f2)',
      border2: 'var(--dsw-alias-border-l2, #e3e6ea)',
      accent: 'var(--dsw-alias-state-business-primary, #4d7ea8)',
      accentSoft: 'var(--dsw-alias-state-business-primary-weak, rgba(77,126,168,0.10))',
      danger: 'var(--dsw-alias-state-error-primary, #b3261e)',
      ok: 'var(--dsw-alias-state-success-primary, #2e7d32)',
      bg1: 'var(--dsw-alias-bg-layer-1, #ffffff)',
      bg2: 'var(--dsw-alias-bg-layer-2, #f6f7f9)',
      card: 'var(--dsw-alias-settings-card-fill, var(--dsw-alias-bg-layer-2, #ffffff))',
      radiusSm: 'var(--dsw-radius-sm, 8px)',
      radiusMd: 'var(--dsw-radius-md, 10px)',
      font: 'var(--dsw-font-ui, system-ui, -apple-system, "Segoe UI", sans-serif)',
      mono: 'var(--ds-font-family-code, ui-monospace, Menlo, monospace)'
    };
    var S = {
      page: { fontFamily: C.font, color: C.text, maxWidth: 720, margin: '0 auto', padding: '4px 4px 40px', fontSize: 14 },
      header: { marginBottom: 14 },
      h1: { fontSize: 19, fontWeight: 600, margin: '0 0 6px' },
      lead: { color: C.secondary, fontSize: 12.5, lineHeight: 1.65, margin: 0 },
      tabs: { display: 'inline-flex', gap: 2, padding: 3, background: C.bg2, borderRadius: 9, margin: '2px 0 16px' },
      tab: { border: 'none', background: 'transparent', color: C.secondary, fontSize: 13, fontWeight: 500, padding: '6px 18px', borderRadius: 7, cursor: 'pointer' },
      tabActive: { border: 'none', background: C.bg1, color: C.text, fontSize: 13, fontWeight: 600, padding: '6px 18px', borderRadius: 7, cursor: 'pointer', boxShadow: '0 1px 2px rgba(0,0,0,0.08)' },
      card: { background: C.card, border: '1px solid ' + C.border1, borderRadius: C.radiusMd, padding: '14px 16px', marginBottom: 12 },
      cardHead: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 2 },
      cardTitle: { fontSize: 14, fontWeight: 600, margin: 0 },
      cardHint: { fontSize: 12, color: C.tertiary, margin: '0 0 12px', lineHeight: 1.5 },
      grid2: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px 14px' },
      field: { display: 'flex', flexDirection: 'column', gap: 5, minWidth: 0 },
      fieldLbl: { fontSize: 12, color: C.secondary, fontWeight: 500 },
      input: { width: '100%', boxSizing: 'border-box', height: 32, padding: '0 10px', borderRadius: C.radiusSm, border: '1px solid ' + C.border2, background: C.bg1, color: C.text, fontSize: 13, outline: 'none' },
      select: { width: '100%', boxSizing: 'border-box', height: 32, padding: '0 8px', borderRadius: C.radiusSm, border: '1px solid ' + C.border2, background: C.bg1, color: C.text, fontSize: 13 },
      btn: { height: 30, padding: '0 12px', borderRadius: C.radiusSm, border: '1px solid ' + C.border2, background: C.bg1, color: C.text, fontSize: 12.5, cursor: 'pointer' },
      btnSm: { height: 26, padding: '0 9px', borderRadius: 7, border: '1px solid ' + C.border2, background: C.bg1, color: C.secondary, fontSize: 12, cursor: 'pointer' },
      btnPrimary: { height: 30, padding: '0 14px', borderRadius: C.radiusSm, border: '1px solid ' + C.accent, background: C.accent, color: '#fff', fontSize: 12.5, cursor: 'pointer' },
      btnDanger: { height: 26, padding: '0 9px', borderRadius: 7, border: '1px solid ' + C.border2, background: C.bg1, color: C.danger, fontSize: 12, cursor: 'pointer' },
      pcard: { padding: '10px 2px', borderBottom: '1px solid ' + C.border1 },
      pHead: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 },
      pName: { fontSize: 13.5, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
      tag: { display: 'inline-block', fontSize: 11, color: 'var(--dsw-alias-state-business-primary-strong, #3a6285)', background: C.accentSoft, borderRadius: 5, padding: '1px 7px', whiteSpace: 'nowrap' },
      status: { fontSize: 11.5, marginLeft: 'auto', whiteSpace: 'nowrap' },
      pMeta: { fontSize: 11.5, color: C.tertiary, fontFamily: C.mono, wordBreak: 'break-all', marginBottom: 6 },
      chips: { display: 'flex', flexWrap: 'wrap', gap: 6 },
      chip: { fontSize: 11.5, color: C.secondary, border: '1px solid ' + C.border1, background: C.bg2, borderRadius: 6, padding: '2px 8px' },
      empty: { fontSize: 12.5, color: C.tertiary, padding: '6px 0 12px', lineHeight: 1.6 },
      addRow: { display: 'flex', alignItems: 'center', gap: 10, marginTop: 4 },
      formCard: { border: '1px solid ' + C.accent, borderRadius: C.radiusMd, padding: '14px 16px', marginBottom: 12, background: C.bg1 },
      formTitle: { fontSize: 13.5, fontWeight: 600, margin: '0 0 12px' },
      modelRow: { display: 'flex', gap: 8, alignItems: 'center', marginBottom: 7 },
      formActions: { display: 'flex', gap: 8, marginTop: 14, alignItems: 'center' },
      notice: { fontSize: 12.5, color: C.accent, marginLeft: 4 },
      foot: { fontSize: 11.5, color: C.tertiary, marginTop: 12, lineHeight: 1.6 },
      hintInline: { fontSize: 12, color: C.tertiary, marginTop: 10 }
    };

    function input(props) { return h('input', Object.assign({ style: S.input }, props)); }
    function btn(label, onClick, style) { return h('button', { type: 'button', style: style || S.btn, onClick: onClick }, label); }
    function optList(items, emptyLabel) {
      var out = [];
      if (emptyLabel !== undefined && emptyLabel !== null) out.push(h('option', { key: '__empty', value: '' }, emptyLabel));
      for (var i = 0; i < items.length; i++) out.push(h('option', { key: items[i].value, value: items[i].value }, items[i].label));
      return out;
    }
    function selectBox(value, items, emptyLabel, onChange, extra) {
      var props = { style: S.select, value: value == null ? '' : value, onChange: onChange };
      if (extra) { for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) props[k] = extra[k]; }
      return h('select', props, optList(items, emptyLabel));
    }
    function capOfModel(m) {
      if (!m) return 'image';
      if (m.capability) return m.capability;
      var p = String(m.protocolId || '');
      if (p.indexOf('video') >= 0) return 'video';
      return 'image';
    }

    function MediaPage() {
      var st = React.useState(null); var data = st[0]; var setData = st[1];
      var mg = React.useState(''); var msg = mg[0]; var setMsg = mg[1];
      var ld = React.useState(true); var loading = ld[0]; var setLoading = ld[1];
      var tb = React.useState('image'); var tab = tb[0]; var setTab = tb[1];
      var fm = React.useState(null); var form = fm[0]; var setForm = fm[1];

      function load() {
        return apiGet(PREFIX + '/state').then(function (d) { setData(d); setLoading(false); })
          .catch(function (e) { setLoading(false); setMsg('加载失败: ' + e.message); });
      }
      React.useEffect(function () { load(); }, []);
      function flash(t) { setMsg(t); }
      function put(body, okMsg) {
        return apiJson('PUT', PREFIX + '/settings', body).then(function () { if (okMsg) flash(okMsg); return load(); })
          .catch(function (e) { flash('保存失败: ' + e.message); });
      }

      function providersForCap(cap) {
        var providers = (data.settings && data.settings.providers) || {};
        var list = [];
        Object.keys(providers).forEach(function (pid) {
          var p = providers[pid];
          if (!p || !p.custom) return;
          var hasCapModels = (p.models || []).some(function (m) { return capOfModel(m) === cap; });
          var belongs = p.capability === cap || (!p.capability && hasCapModels);
          if (belongs && hasCapModels) list.push({ pid: pid, p: p });
        });
        return list;
      }
      function protocolLabel(cap, protocolId) {
        var arr = (data.protocols && data.protocols[cap]) || [];
        for (var i = 0; i < arr.length; i++) if (arr[i].protocolId === protocolId) return arr[i].label;
        return protocolId || '—';
      }
      function saveDefault(cap, value) {
        if (!value) { var b = { defaults: {} }; b.defaults[cap] = null; put(b, '已更新默认模型'); return; }
        var parts = String(value).split('|');
        var body = { defaults: {} };
        body.defaults[cap] = { provider: parts[0], id: parts.slice(1).join('|') };
        put(body, '已更新默认模型');
      }
      function saveMediaDefault(cap, key, val) {
        var d = {}; d[key] = (val === '' ? null : val);
        var body = { mediaDefaults: {} }; body.mediaDefaults[cap] = d;
        put(body, '已保存参数');
      }
      function deleteProvider(pid) {
        if (typeof window !== 'undefined' && window.confirm && !window.confirm('删除该供应商？其默认模型选择也会失效。')) return;
        var body = { providers: {} }; body.providers[pid] = null;
        put(body, '已删除供应商');
      }
      function openAdd(cap) {
        var protos = (data.protocols && data.protocols[cap]) || [];
        setForm({ cap: cap, pid: null, editing: false, templateId: '', name: '', protocolId: (protos[0] && protos[0].protocolId) || '', baseUrl: '', apiKey: '', hasKey: false, models: [] });
      }
      function openEdit(pid, p, cap) {
        var protos = (data.protocols && data.protocols[cap]) || [];
        var models = (p.models || []).filter(function (m) { return capOfModel(m) === cap; }).map(function (m) { return { id: m.id, name: m.name || m.id }; });
        setForm({ cap: cap, pid: pid, editing: true, templateId: '', name: p.name || '', protocolId: p.protocolId || (protos[0] && protos[0].protocolId) || '', baseUrl: p.baseUrl || '', apiKey: '', hasKey: !!p.hasApiKey, models: models });
      }
      function applyTemplate(templateId) {
        var presets = (data.presets && data.presets[form.cap]) || [];
        var tpl = null; for (var i = 0; i < presets.length; i++) if (presets[i].id === templateId) tpl = presets[i];
        var next = Object.assign({}, form);
        next.templateId = templateId;
        if (tpl && !tpl.custom) {
          next.name = tpl.name || next.name;
          next.baseUrl = tpl.baseUrl || '';
          if (tpl.protocolId) next.protocolId = tpl.protocolId;
          next.models = (tpl.models || []).map(function (m) { return { id: m.id, name: m.name || m.id }; });
        } else if (tpl && tpl.custom) {
          if (!next.protocolId && tpl.protocolId) next.protocolId = tpl.protocolId;
        }
        setForm(next);
      }
      function setField(k, v) { var o = Object.assign({}, form); o[k] = v; setForm(o); }
      function setModelRow(i, k, v) { var models = form.models.slice(); var mm = Object.assign({}, models[i]); mm[k] = v; models[i] = mm; setForm(Object.assign({}, form, { models: models })); }
      function addModelRow() { setForm(Object.assign({}, form, { models: form.models.concat([{ id: '', name: '' }]) })); }
      function removeModelRow(i) { var models = form.models.slice(); models.splice(i, 1); setForm(Object.assign({}, form, { models: models })); }
      function saveForm() {
        var name = String(form.name || '').trim();
        if (!name) { flash('请填写供应商名称'); return; }
        if (!form.protocolId) { flash('请选择协议'); return; }
        var models = (form.models || []).filter(function (m) { return String(m.id || '').trim(); }).map(function (m) { return { id: String(m.id).trim(), name: String(m.name || m.id).trim(), capability: form.cap, protocolId: form.protocolId }; });
        if (!models.length) { flash('请至少添加一个模型'); return; }
        var pid = form.pid || ('p_' + form.cap + '_' + Date.now().toString(36));
        var payload = { name: name, protocolId: form.protocolId, baseUrl: String(form.baseUrl || ''), capability: form.cap, models: models };
        if (form.apiKey !== '') payload.apiKey = form.apiKey;
        else if (!form.hasKey) payload.apiKey = '';
        var body = { providers: {} }; body.providers[pid] = payload;
        if (!defaults[form.cap]) { body.defaults = {}; body.defaults[form.cap] = { provider: pid, id: models[0].id }; }
        apiJson('PUT', PREFIX + '/settings', body).then(function () { setForm(null); flash('已保存供应商'); return load(); }).catch(function (e) { flash('保存失败: ' + e.message); });
      }

      if (loading && !data) return h('div', { style: S.page }, h('div', { style: S.header }, h('h1', { style: S.h1 }, '多媒体')), h('div', { style: S.empty }, '加载中…'));
      if (!data) return h('div', { style: S.page }, h('div', { style: S.empty }, msg || '加载失败'));

      var settings = data.settings || {};
      var defaults = settings.defaults || {};
      var mediaDefaults = settings.mediaDefaults || {};
      var protocols = settings.protocols || { image: [], video: [] };
      var presets = settings.presets || { image: [], video: [] };

      function defaultCard(cap) {
        var shown = providersForCap(cap);
        var opts = [];
        shown.forEach(function (x) {
          (x.p.models || []).forEach(function (m) {
            if (capOfModel(m) !== cap) return;
            opts.push({ value: x.pid + '|' + m.id, label: (x.p.name || x.pid) + ' · ' + (m.name || m.id), protocolId: m.protocolId });
          });
        });
        var cur = defaults[cap] ? (defaults[cap].provider + '|' + defaults[cap].id) : '';
        var curOpt = null; for (var i = 0; i < opts.length; i++) if (opts[i].value === cur) curOpt = opts[i];
        var proto = null;
        if (curOpt) { var arr = protocols[cap] || []; for (var j = 0; j < arr.length; j++) if (arr[j].protocolId === curOpt.protocolId) proto = arr[j]; }
        var md = mediaDefaults[cap] || {};
        var isOpenAI = proto && proto.protocolId === 'openai-images';
        var fields = [];
        fields.push(h('div', { key: 'model', style: S.field },
          h('span', { style: S.fieldLbl }, '默认模型'),
          selectBox(cur, opts, opts.length ? '选择该板块的默认模型' : '尚未添加供应商', function (e) { saveDefault(cap, e.target.value); }, { disabled: !opts.length })));
        if (proto) {
          if (proto.ratios && proto.ratios.length) {
            var ratioItems = proto.ratios.map(function (r) { return { value: r, label: r }; });
            fields.push(h('div', { key: 'ratio', style: S.field }, h('span', { style: S.fieldLbl }, '默认比例'),
              selectBox(md.ratio || '', ratioItems, '跟随模型默认', function (e) { saveMediaDefault(cap, 'ratio', e.target.value); })));
          }
          if (proto.resolutions && proto.resolutions.length) {
            var resItems = proto.resolutions.map(function (r) { return { value: r, label: r }; });
            fields.push(h('div', { key: 'res', style: S.field }, h('span', { style: S.fieldLbl }, '默认分辨率'),
              selectBox(md.resolution || '', resItems, '跟随模型默认', function (e) { saveMediaDefault(cap, 'resolution', e.target.value); })));
          }
          if (cap === 'video') {
            fields.push(h('div', { key: 'dur', style: S.field }, h('span', { style: S.fieldLbl }, '默认时长（秒）'),
              input({ type: 'number', min: 1, placeholder: '如 5', value: md.duration === undefined || md.duration === null ? '' : md.duration, onChange: function (e) { saveMediaDefault(cap, 'duration', e.target.value === '' ? '' : Number(e.target.value)); } })));
          }
          if (isOpenAI) {
            fields.push(h('div', { key: 'q', style: S.field }, h('span', { style: S.fieldLbl }, '默认质量'),
              selectBox(md.quality || '', [{ value: 'high', label: 'high' }, { value: 'medium', label: 'medium' }, { value: 'low', label: 'low' }], '默认', function (e) { saveMediaDefault(cap, 'quality', e.target.value); })));
          }
        }
        return h('div', { style: S.card },
          h('div', { style: S.cardHead }, h('div', { style: S.cardTitle }, '默认模型与参数')),
          h('div', { style: S.cardHint }, '模型在对话中被调用时，未显式指定参数则使用这里的默认值。'),
          h('div', { style: S.grid2 }, fields),
          proto ? null : h('div', { style: S.hintInline }, '先添加并选择默认模型后，可配置比例 / 分辨率等参数。'));
      }

      function providerCard(cap, pid, p, isLast) {
        var models = (p.models || []).filter(function (m) { return capOfModel(m) === cap; });
        return h('div', { key: pid, style: isLast ? Object.assign({}, S.pcard, { borderBottom: 'none' }) : S.pcard },
          h('div', { style: S.pHead },
            h('span', { style: S.pName }, p.name || pid),
            h('span', { style: S.tag }, protocolLabel(cap, p.protocolId)),
            h('span', { style: Object.assign({}, S.status, { color: p.hasApiKey ? C.ok : C.danger }) }, p.hasApiKey ? '已配置 Key' : '未配置 Key'),
            btn('编辑', function () { openEdit(pid, p, cap); }, S.btnSm),
            btn('删除', function () { deleteProvider(pid); }, S.btnDanger)),
          p.baseUrl ? h('div', { style: S.pMeta }, p.baseUrl) : null,
          h('div', { style: S.chips }, models.map(function (m) { return h('span', { key: m.id, style: S.chip }, m.name || m.id); })));
      }

      function providersCard(cap) {
        var list = providersForCap(cap);
        return h('div', { style: S.card },
          h('div', { style: S.cardHead }, h('div', { style: S.cardTitle }, '供应商')),
          h('div', { style: S.cardHint }, '为「' + (cap === 'video' ? '视频' : '图片') + '」添加可调用的模型供应商，每个供应商选择一种协议（决定接口格式）。'),
          list.length ? list.map(function (x, i) { return providerCard(cap, x.pid, x.p, i === list.length - 1); }) : h('div', { style: S.empty }, '还没有供应商。点击下方按钮添加：可选 OpenAI、火山方舟、Gemini、DashScope、MiniMax、Agnes，或自定义 OpenAI 兼容接口。'),
          h('div', { style: S.addRow }, btn('+ 添加供应商', function () { openAdd(cap); }, S.btnPrimary)));
      }

      function formCard() {
        var cap = form.cap;
        var protoItems = (protocols[cap] || []).map(function (p) { return { value: p.protocolId, label: p.label + '（' + p.protocolId + '）' }; });
        var presetItems = (presets[cap] || []).map(function (t) { return { value: t.id, label: t.name }; });
        return h('div', { style: S.formCard },
          h('div', { style: S.formTitle }, form.editing ? '编辑供应商' : ('添加' + (cap === 'video' ? '视频' : '图片') + '供应商')),
          (!form.editing) ? h('div', { style: Object.assign({}, S.field, { marginBottom: 10 }) }, h('span', { style: S.fieldLbl }, '预设'),
            selectBox(form.templateId || '', presetItems, '从预设开始…', function (e) { applyTemplate(e.target.value); })) : null,
          h('div', { style: S.grid2 },
            h('div', { style: S.field }, h('span', { style: S.fieldLbl }, '名称'), input({ placeholder: '如 OpenAI / 我的火山', value: form.name, onChange: function (e) { setField('name', e.target.value); } })),
            h('div', { style: S.field }, h('span', { style: S.fieldLbl }, '协议'), selectBox(form.protocolId, protoItems, undefined, function (e) { setField('protocolId', e.target.value); }))),
          h('div', { style: Object.assign({}, S.grid2, { marginTop: 10 }) },
            h('div', { style: S.field }, h('span', { style: S.fieldLbl }, 'Base URL'), input({ placeholder: '留空使用该协议默认地址', value: form.baseUrl, onChange: function (e) { setField('baseUrl', e.target.value); } })),
            h('div', { style: S.field }, h('span', { style: S.fieldLbl }, 'API Key'),
              h('div', { style: { display: 'flex', gap: 6 } },
                input({ type: 'password', placeholder: form.hasKey ? '已配置，留空则不修改' : '粘贴该供应商的 API Key', value: form.apiKey, onChange: function (e) { setField('apiKey', e.target.value); } }),
                form.hasKey ? btn('清除', function () { var o = Object.assign({}, form); o.apiKey = ''; o.hasKey = false; setForm(o); }, S.btnDanger) : null))),
          h('div', { style: { marginTop: 12 } },
            h('span', { style: S.fieldLbl }, '模型'),
            h('div', { style: { marginTop: 6 } }, form.models.map(function (m, i) {
              return h('div', { key: i, style: S.modelRow },
                input({ placeholder: '模型 ID', value: m.id, onChange: function (e) { setModelRow(i, 'id', e.target.value); } }),
                input({ placeholder: '显示名（可选）', value: m.name, onChange: function (e) { setModelRow(i, 'name', e.target.value); } }),
                btn('×', function () { removeModelRow(i); }, S.btnDanger));
            })),
            h('div', { style: { marginTop: 4 } }, btn('+ 添加模型', addModelRow, S.btnSm))),
          h('div', { style: S.formActions },
            btn(form.editing ? '保存修改' : '保存供应商', saveForm, S.btnPrimary),
            btn('取消', function () { setForm(null); }, S.btn),
            msg ? h('span', { style: S.notice }, msg) : null));
      }

      var cap = tab;
      return h('div', { style: S.page },
        h('div', { style: S.header },
          h('h1', { style: S.h1 }, '多媒体'),
          h('p', { style: S.lead }, '配置图片 / 视频模型的供应商、默认模型与默认参数。配置后，DSH 可在对话中调用这些模型生成内容；本页只做配置，不在此直接生成。')),
        h('div', { style: S.tabs }, CAPS.map(function (c) {
          return h('button', { key: c.key, type: 'button', style: tab === c.key ? S.tabActive : S.tab, onClick: function () { setTab(c.key); setForm(null); } }, c.title);
        })),
        defaultCard(cap),
        providersCard(cap),
        (form && form.cap === cap) ? formCard() : null,
        (msg && !form) ? h('div', { style: Object.assign({}, S.foot, { color: C.accent }) }, msg) : null,
        h('div', { style: S.foot }, '数据目录：' + ((data.meta && data.meta.root) || '') + '　|　内置协议适配：OpenAI / 火山方舟 / Gemini / DashScope / MiniMax / Agnes。'));
    }

    function apply(ctx) {
      ctx.slots.inject('settings.section', function () {
        return ctx.slots.register({ name: 'settings.section', id: SETTINGS_ID, order: 44, label: function () { return '多媒体'; }, inject: function () { return {}; } }, MediaPage);
      });
    }

    exports.apply = apply;
    exports.inject = ['slots'];
    exports.__internals = { MediaPage: MediaPage, SETTINGS_ID: SETTINGS_ID };
    return module.exports;
  }
});
