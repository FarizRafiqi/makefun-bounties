// Token Radar v2 dashboard: reads window.RADAR (data.js), verifies implied values
// client-side, and renders a filterable, sortable board with per-protocol farm plans.
(function () {
  'use strict';

  var DATA = window.RADAR;
  if (!DATA) return;
  var app = document.getElementById('board');
  var defaultModel = Object.assign({}, DATA.model);
  var state = {
    q: '',
    tier: 'all',
    category: 'all',
    chain: 'all',
    tab: 'pre-token',
    sort: 'implied',
    dir: -1,
    selected: null,
    model: Object.assign({}, DATA.model),
  };

  var usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd.format(n);
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }

  // Exact mirror of lib/model.ts impliedValue()
  function impliedOf(row, model) {
    var rawG = row.change_7d === null || row.change_7d === undefined ? 0 : row.change_7d;
    var growth = Math.min(model.growth_cap, Math.max(model.growth_floor, rawG));
    var growthMult = 1 + (growth / 100) * model.growth_weight;
    var age = row.age_days === null || row.age_days === undefined ? model.unknown_age_days : row.age_days;
    var maturity = model.maturity_floor + (Math.min(Math.max(age, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
    var extraChains = Math.min(Math.max((row.chains ? row.chains.length : 0) - 1, 0), model.chain_cap);
    var chainMult = 1 + extraChains * model.chain_weight;
    return Math.max(1, Math.round(row.tvl_usd * model.base_multiple * growthMult * maturity * chainMult));
  }

  function isSandboxModified() {
    return (
      state.model.base_multiple !== defaultModel.base_multiple ||
      state.model.growth_weight !== defaultModel.growth_weight ||
      state.model.chain_weight !== defaultModel.chain_weight
    );
  }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
      else if (typeof child === 'string') node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }

  // Exact mirror of lib/model.ts farmSteps()
  function chainOf(p) { return p.chains && p.chains.length > 0 ? p.chains[0] : 'its primary chain'; }
  function gasEstimateFor(chain) {
    var c = chain.toLowerCase();
    if (c === 'ethereum') return { setup: '~$8-15 in ETH gas', weekly: '~$4-8 in ETH gas/wk' };
    if (['solana', 'base', 'arbitrum', 'optimism', 'sui', 'aptos', 'polygon', 'bsc', 'avalanche', 'hyperliquid l1'].indexOf(c) >= 0) {
      return { setup: 'under $0.50 in gas', weekly: 'under $0.25/wk in gas' };
    }
    return { setup: '~$1-3 in native gas', weekly: '~$0.50-1.50/wk in gas' };
  }
  function capitalFor(p) {
    if (p.tvl_usd >= 5e9) return 250;
    if (p.tvl_usd >= 1e9) return 150;
    if (p.tvl_usd >= 1e8) return 100;
    return 50;
  }
  function holdDaysFor(age) {
    if (age === null || age === undefined) return 45;
    if (age < 180) return 60;
    if (age < 365) return 45;
    return 30;
  }
  function actionFor(p, capital, chain) {
    var c = (p.category || '').toLowerCase();
    var name = p.name;
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) {
      return 'Supply $' + capital + ' USDC as collateral on ' + name + ' (' + chain + ') and borrow 25-35% against it to register active credit usage.';
    }
    if (c.indexOf('dex') >= 0 || c.indexOf('yield') >= 0 || c.indexOf('leveraged farm') >= 0) {
      return 'Provide $' + capital + ' into ' + name + "'s highest-volume pool on " + chain + ' and stake any LP receipt tokens if supported.';
    }
    if (c.indexOf('bridge') >= 0) {
      return 'Bridge $' + capital + ' USDC to ' + chain + ' via ' + name + ' in 2 separate transfers and execute one follow-on swap.';
    }
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) {
      return 'Stake $' + capital + ' of ' + chain + "'s native asset through " + name + ' and hold the liquid receipt token in the same wallet.';
    }
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0) {
      return 'Deposit $' + capital + ' USDC margin on ' + name + ' (' + chain + ') and maintain a low-leverage delta-neutral position.';
    }
    if (c.indexOf('prediction') >= 0) {
      return 'Deposit $' + capital + ' on ' + name + ' (' + chain + ') and place 2-3 small positions across active high-liquidity markets.';
    }
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0) {
      return 'Deposit $' + capital + ' USDC into ' + name + "'s flagship vault on " + chain + ' and retain the vault share tokens.';
    }
    if (c.indexOf('stable') >= 0 || c.indexOf('rwa') >= 0) {
      return 'Mint or deposit $' + capital + ' of ' + name + "'s yield-bearing stable/RWA asset on " + chain + ' and hold it on-chain.';
    }
    if (c.indexOf('insurance') >= 0) {
      return 'Underwrite or purchase $' + capital + ' of active cover on ' + name + ' (' + chain + ') through a full epoch.';
    }
    return 'Deposit $' + capital + ' USDC into ' + name + "'s core vault on " + chain + ' and keep the position active.';
  }
  function farmSteps(p) {
    var chain = chainOf(p);
    var capital = capitalFor(p);
    var hold = holdDaysFor(p.age_days);
    var gas = gasEstimateFor(chain);
    return [
      { text: 'Fund a dedicated ' + chain + ' wallet with $' + capital + ' USDC plus native gas so farming activity stays isolated.', cost: '$' + capital + ' principal + ' + gas.setup, time: '5 minutes' },
      { text: actionFor(p, capital, chain), cost: '$' + capital + ' deployed + ' + gas.setup, time: '10 minutes' },
      { text: 'Execute 1-2 organic transactions per week on ' + p.name + ' (rebalance, claim/compound, or swap) to build multi-epoch consistency.', cost: gas.weekly, time: '5 minutes/week' },
      { text: 'Maintain the open position for at least ' + hold + ' consecutive days across multiple snapshot windows.', cost: '$' + capital + ' locked capital (0% protocol fee assumed)', time: hold + ' days' },
      { text: 'Verify points or leaderboard eligibility only via ' + p.name + "'s official docs and revoke unused token approvals after snapshots.", cost: 'under $0.50 gas for revoke', time: '5 minutes' },
      { text: 'Record wallet address, deposit tx hashes, and entry/exit dates in a tracking sheet before unwinding.', cost: '$0', time: '3 minutes' }
    ];
  }

  function readHash() {
    var hash = window.location.hash.replace(/^#/, '');
    if (!hash) return;
    var params = new URLSearchParams(hash);
    if (params.get('q')) state.q = params.get('q');
    if (params.get('tier')) state.tier = params.get('tier');
    if (params.get('category')) state.category = params.get('category');
    if (params.get('chain')) state.chain = params.get('chain');
    if (params.get('p')) state.selected = params.get('p');
  }
  function writeHash() {
    var params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.tier !== 'all') params.set('tier', state.tier);
    if (state.category !== 'all') params.set('category', state.category);
    if (state.chain !== 'all') params.set('chain', state.chain);
    if (state.selected) params.set('p', state.selected);
    var next = params.toString();
    if (next) window.history.replaceState(null, '', '#' + next);
    else window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }

  function filteredRows() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (state.tier === 'watchlist' && !r.is_watchlist) return false;
      if (state.tier === 'early' && r.is_watchlist) return false;
      if (state.category !== 'all' && (r.category || 'Other') !== state.category) return false;
      if (state.chain !== 'all' && (r.chains || []).indexOf(state.chain) < 0) return false;
      if (!q) return true;
      var hay = [r.name, r.slug, r.category, (r.chains || []).join(' ')].join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }

  function rowValue(r) {
    return isSandboxModified() ? impliedOf(r, state.model) : r.implied_value_usd;
  }

  function sortedRows(list) {
    var key = state.sort;
    return list.slice().sort(function (a, b) {
      var av, bv;
      if (key === 'name') { av = a.name.toLowerCase(); bv = b.name.toLowerCase(); }
      else if (key === 'tvl') { av = a.tvl_usd; bv = b.tvl_usd; }
      else if (key === 'growth') { av = a.change_7d === null ? -Infinity : a.change_7d; bv = b.change_7d === null ? -Infinity : b.change_7d; }
      else if (key === 'age') { av = a.age_days === null ? Infinity : a.age_days; bv = b.age_days === null ? Infinity : b.age_days; }
      else if (key === 'signal') { av = a.signal_score; bv = b.signal_score; }
      else { av = rowValue(a); bv = rowValue(b); }
      if (av < bv) return -state.dir;
      if (av > bv) return state.dir;
      return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
    });
  }

  function header() {
    return el('header', { class: 'top' },
      el('div', { class: 'brand' },
        el('span', { class: 'pulse' }),
        el('span', { class: 'brand-name', text: 'Token Radar' }),
        el('span', { class: 'pill live', text: DATA.model_version })
      ),
      el('div', { class: 'top-meta' },
        el('span', { class: 'pill', text: 'Snapshot ' + DATA.as_of }),
        el('span', { class: 'pill', text: 'Floor $' + Math.round(DATA.floor_usd / 1e6) + 'M TVL' }),
        el('span', { class: 'pill', text: DATA.board_size + ' Pre-Token / ' + DATA.live_size + ' Live' })
      )
    );
  }

  function kpiStrip() {
    var totalTvl = DATA.rows.reduce(function (acc, r) { return acc + r.tvl_usd; }, 0);
    var topVal = DATA.rows.length ? rowValue(DATA.rows[0]) : 0;
    var growths = DATA.rows.filter(function (r) { return r.change_7d !== null; }).map(function (r) { return r.change_7d; }).sort(function (a, b) { return a - b; });
    var medGrowth = growths.length ? growths[Math.floor(growths.length / 2)] : 0;
    return el('section', { class: 'kpis', 'aria-label': 'Board summary' },
      el('div', { class: 'kpi' },
        el('span', { class: 'kpi-label', text: 'Watchlist coverage' }),
        el('span', { class: 'kpi-val', text: DATA.watchlist_size + ' / ' + DATA.watchlist_size }),
        el('span', { class: 'kpi-sub', text: DATA.early_size + ' early protocols below $50M' })
      ),
      el('div', { class: 'kpi' },
        el('span', { class: 'kpi-label', text: 'Pre-token TVL tracked' }),
        el('span', { class: 'kpi-val', text: fmtUsd(totalTvl) }),
        el('span', { class: 'kpi-sub', text: 'Across ' + DATA.board_size + ' ranked protocols' })
      ),
      el('div', { class: 'kpi' },
        el('span', { class: 'kpi-label', text: 'Top implied value' }),
        el('span', { class: 'kpi-val', text: fmtUsd(topVal) }),
        el('span', { class: 'kpi-sub', text: DATA.rows.length ? DATA.rows[0].name : '' })
      ),
      el('div', { class: 'kpi' },
        el('span', { class: 'kpi-label', text: 'Median 7d TVL growth' }),
        el('span', { class: 'kpi-val ' + (medGrowth >= 0 ? 'pos' : 'neg'), text: fmtPct(medGrowth) }),
        el('span', { class: 'kpi-sub', text: DATA.live_size + ' live-token benchmarks separate' })
      )
    );
  }

  function controls() {
    var categories = Array.from(new Set(DATA.rows.map(function (r) { return r.category || 'Other'; }))).sort();
    var chainCounts = {};
    DATA.rows.forEach(function (r) { (r.chains || []).forEach(function (c) { chainCounts[c] = (chainCounts[c] || 0) + 1; }); });
    var chains = Object.keys(chainCounts).sort(function (a, b) { return chainCounts[b] - chainCounts[a] || (a < b ? -1 : 1); }).slice(0, 20);

    var search = el('input', { type: 'search', id: 'q', placeholder: 'Search name, category or chain...', value: state.q, 'aria-label': 'Search the board' });
    search.addEventListener('input', function () { state.q = search.value; writeHash(); render(); });

    var tierSel = el('select', { id: 'tier', 'aria-label': 'Filter by tier' },
      el('option', { value: 'all', text: 'All tiers (' + DATA.board_size + ')', selected: state.tier === 'all' ? 'selected' : null }),
      el('option', { value: 'watchlist', text: 'Watchlist $50M+ (' + DATA.watchlist_size + ')', selected: state.tier === 'watchlist' ? 'selected' : null }),
      el('option', { value: 'early', text: 'Early Radar <$50M (' + DATA.early_size + ')', selected: state.tier === 'early' ? 'selected' : null })
    );
    tierSel.addEventListener('change', function () { state.tier = tierSel.value; writeHash(); render(); });

    var catSel = el('select', { id: 'category', 'aria-label': 'Filter by category' },
      el('option', { value: 'all', text: 'All categories' }),
      categories.map(function (c) { return el('option', { value: c, text: c, selected: c === state.category ? 'selected' : null }); })
    );
    catSel.addEventListener('change', function () { state.category = catSel.value; writeHash(); render(); });

    var chainSel = el('select', { id: 'chain', 'aria-label': 'Filter by chain' },
      el('option', { value: 'all', text: 'All chains' }),
      chains.map(function (c) { return el('option', { value: c, text: c + ' (' + chainCounts[c] + ')', selected: c === state.chain ? 'selected' : null }); })
    );
    chainSel.addEventListener('change', function () { state.chain = chainSel.value; writeHash(); render(); });

    var pre = el('button', { type: 'button', 'aria-pressed': state.tab === 'pre-token' ? 'true' : 'false', text: 'Pre-token', onclick: function () { state.tab = 'pre-token'; render(); } });
    var live = el('button', { type: 'button', 'aria-pressed': state.tab === 'live' ? 'true' : 'false', text: 'Live benchmarks', onclick: function () { state.tab = 'live'; render(); } });

    var shown = state.tab === 'pre-token' ? filteredRows().length + ' shown' : DATA.live.length + ' live tokens';
    return el('div', { class: 'controls' },
      el('div', { class: 'field' }, el('label', { for: 'q', text: 'Search' }), search),
      el('div', { class: 'field' }, el('label', { for: 'tier', text: 'Tier' }), tierSel),
      el('div', { class: 'field' }, el('label', { for: 'category', text: 'Category' }), catSel),
      el('div', { class: 'field' }, el('label', { for: 'chain', text: 'Chain' }), chainSel),
      el('div', { class: 'field' }, el('span', { class: 'field-lbl', text: 'View' }), el('div', { class: 'tabs' }, pre, live)),
      el('span', { class: 'count', text: shown })
    );
  }

  function sortHeader(key, label) {
    return el('th', { scope: 'col' },
      el('button', { type: 'button', onclick: function () { if (state.sort === key) state.dir = -state.dir; else { state.sort = key; state.dir = -1; } render(); } },
        label,
        state.sort === key ? el('span', { 'aria-hidden': 'true', text: state.dir < 0 ? ' ↓' : ' ↑' }) : null
      )
    );
  }

  function boardTable() {
    var list = sortedRows(filteredRows());
    if (list.length === 0) {
      return el('div', { class: 'panel' }, el('div', { class: 'empty' },
        el('h2', { text: 'No protocol matches those filters' }),
        el('p', { text: 'Reset the search, tier, category, or chain filter to view the ranked board.' }),
        el('button', { class: 'button primary', type: 'button', text: 'Reset filters', onclick: function () { state.q = ''; state.tier = 'all'; state.category = 'all'; state.chain = 'all'; writeHash(); render(); } })
      ));
    }
    var maxVal = list.reduce(function (m, r) { return Math.max(m, rowValue(r)); }, 1);
    var tbody = el('tbody');
    list.forEach(function (r) {
      var val = rowValue(r);
      var growth = r.change_7d === null ? 'n/a' : fmtPct(r.change_7d);
      var growthClass = r.change_7d === null ? '' : r.change_7d >= 0 ? 'pos' : 'neg';
      var chainsText = r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') + (r.chains.length > 2 ? ' +' + (r.chains.length - 2) : '') : 'unlisted chain';
      tbody.appendChild(el('tr', {
        'data-selected': state.selected === r.slug ? 'true' : 'false',
        tabindex: '0',
        onclick: function () { openDetail(r.slug); },
        onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(r.slug); } }
      },
        el('td', { class: 'num', text: '#' + r.rank }),
        el('td', null, el('div', { class: 'name' },
          el('b', { text: r.name }),
          el('span', { class: 'sub', text: (r.category || 'Other') + ' · ' + chainsText })
        )),
        el('td', null, el('span', { class: 'pill ' + (r.is_watchlist ? 'watch' : 'early'), text: r.is_watchlist ? 'Watchlist' : 'Early' })),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + growthClass, text: growth }),
        el('td', { class: 'num', text: fmtAge(r.age_days) }),
        el('td', { class: 'num' }, el('span', { class: 'score-pill', text: String(r.signal_score) })),
        el('td', null, el('div', { class: 'implied' },
          el('div', { class: 'bar', 'aria-hidden': 'true' }, el('i', { style: 'width:' + Math.max(4, Math.round((val / maxVal) * 100)) + '%' })),
          el('span', { class: 'num', text: fmtUsd(val) })
        ))
      ));
    });
    return el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('thead', null, el('tr', null,
            sortHeader('implied', 'Rank'),
            sortHeader('name', 'Protocol'),
            el('th', { scope: 'col', text: 'Tier' }),
            sortHeader('tvl', 'TVL'),
            sortHeader('growth', '7d'),
            sortHeader('age', 'Age'),
            sortHeader('signal', 'Signal'),
            sortHeader('implied', 'Implied value')
          )),
          tbody
        )
      )
    );
  }

  function liveTable() {
    var tbody = el('tbody');
    DATA.live.forEach(function (r) {
      var ratio = r.mcap_usd && r.tvl_usd > 0 ? (r.mcap_usd / r.tvl_usd).toFixed(2) + 'x' : 'n/a';
      tbody.appendChild(el('tr', null,
        el('td', null, el('span', { class: 'pill live', text: r.symbol || 'LIVE' })),
        el('td', null, el('div', { class: 'name' },
          el('b', { text: r.name }),
          el('span', { class: 'sub', text: (r.category || 'Other') + ' · ' + (r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') : 'multi-chain') })
        )),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + (r.change_7d !== null && r.change_7d >= 0 ? 'pos' : 'neg'), text: fmtPct(r.change_7d) }),
        el('td', { class: 'num', text: fmtUsd(r.mcap_usd) }),
        el('td', { class: 'num', text: ratio })
      ));
    });
    return el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('thead', null, el('tr', null,
            el('th', { scope: 'col', text: 'Ticker' }),
            el('th', { scope: 'col', text: 'Protocol' }),
            el('th', { scope: 'col', text: 'TVL' }),
            el('th', { scope: 'col', text: '7d' }),
            el('th', { scope: 'col', text: 'Market cap' }),
            el('th', { scope: 'col', text: 'MCap / TVL' })
          )),
          tbody
        )
      )
    );
  }

  function modelPanel() {
    var m = state.model;
    var s1 = el('input', { type: 'range', min: '0.10', max: '0.60', step: '0.05', value: String(m.base_multiple) });
    s1.addEventListener('input', function () { state.model.base_multiple = parseFloat(s1.value); render(); });
    var s2 = el('input', { type: 'range', min: '0.10', max: '1.00', step: '0.05', value: String(m.growth_weight) });
    s2.addEventListener('input', function () { state.model.growth_weight = parseFloat(s2.value); render(); });
    var s3 = el('input', { type: 'range', min: '0.00', max: '0.08', step: '0.01', value: String(m.chain_weight) });
    s3.addEventListener('input', function () { state.model.chain_weight = parseFloat(s3.value); render(); });

    return el('section', { class: 'panel model-box' },
      el('div', { class: 'model-head' },
        el('div', null,
          el('h2', { text: 'Valuation Model & Live Sandbox (' + DATA.model_version + ')' }),
          el('p', { class: 'sub', text: 'Derived strictly from snapshot figures (TVL, 7d growth, listing age, chain reach). No protocol name is hardcoded.' })
        ),
        isSandboxModified() ? el('button', { class: 'button', type: 'button', text: 'Reset to sealed baseline', onclick: function () { state.model = Object.assign({}, defaultModel); render(); } }) : null
      ),
      el('div', { class: 'formula', text: 'implied = round( tvl_usd × ' + m.base_multiple.toFixed(2) + ' × (1 + clamp(change_7d, ' + m.growth_floor + ', ' + m.growth_cap + ')/100 × ' + m.growth_weight.toFixed(2) + ') × (' + m.maturity_floor + ' + min(age_days, ' + m.maturity_days + ')/' + m.maturity_days + ' × ' + m.maturity_range + ') × (1 + min(chains-1, ' + m.chain_cap + ') × ' + m.chain_weight.toFixed(2) + ') )' }),
      el('div', { class: 'sliders' },
        el('label', { class: 'slider-item' }, el('span', null, 'Base TVL multiple: ', el('strong', { text: m.base_multiple.toFixed(2) + 'x' })), s1),
        el('label', { class: 'slider-item' }, el('span', null, '7d growth weight: ', el('strong', { text: m.growth_weight.toFixed(2) + 'x' })), s2),
        el('label', { class: 'slider-item' }, el('span', null, 'Chain reach bonus/chain: ', el('strong', { text: '+' + Math.round(m.chain_weight * 100) + '%' })), s3)
      )
    );
  }

  var dialog = el('dialog', { class: 'detail', id: 'detail', 'aria-labelledby': 'detail-title' });
  dialog.addEventListener('close', function () { state.selected = null; writeHash(); });

  function openDetail(slug) {
    var row = DATA.rows.filter(function (r) { return r.slug === slug; })[0];
    if (!row) return;
    state.selected = slug;
    writeHash();
    dialog.textContent = '';
    var steps = farmSteps(row);
    var computed = impliedOf(row, defaultModel);

    dialog.appendChild(el('div', { class: 'detail-head' },
      el('div', null,
        el('span', { class: 'sub', text: 'Rank #' + row.rank + ' of ' + DATA.board_size + ' · Signal ' + row.signal_score + '/99' }),
        el('h2', { id: 'detail-title', text: row.name }),
        el('div', { class: 'detail-tags' },
          el('span', { class: 'pill ' + (row.is_watchlist ? 'watch' : 'early'), text: row.is_watchlist ? 'Watchlist ($50M+)' : 'Early Radar (<$50M)' }),
          el('span', { class: 'pill', text: row.category || 'Other' }),
          (row.chains || []).slice(0, 4).map(function (c) { return el('span', { class: 'pill', text: c }); })
        )
      ),
      el('button', { class: 'close', type: 'button', 'aria-label': 'Close details', text: 'Close', onclick: function () { dialog.close(); } })
    ));

    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Implied Valuation Breakdown' }),
      el('div', { class: 'equation' },
        el('div', null, el('span', { text: 'Total Value Locked (TVL)' }), el('b', { text: fmtUsd(row.tvl_usd) })),
        el('div', null, el('span', { text: '7d TVL change' }), el('b', { class: row.change_7d !== null && row.change_7d >= 0 ? 'pos' : 'neg', text: fmtPct(row.change_7d) })),
        el('div', null, el('span', { text: 'Listing age (no token)' }), el('b', { text: fmtAge(row.age_days) })),
        el('div', null, el('span', { text: 'Growth multiplier' }), el('b', { text: row.growth_multiplier + 'x' })),
        el('div', null, el('span', { text: 'Maturity multiplier' }), el('b', { text: row.maturity_multiplier + 'x' })),
        el('div', null, el('span', { text: 'Chain reach multiplier' }), el('b', { text: row.chain_multiplier + 'x' })),
        el('div', { class: 'eq-total' }, el('span', { text: 'Implied Value (' + DATA.model_version + ')' }), el('b', { text: fmtUsd(row.implied_value_usd) }))
      ),
      el('p', { class: 'sub', style: 'margin-top:8px', text: 'Client verification: ' + fmtUsd(computed) + (computed === row.implied_value_usd ? ' (matches board.json exactly).' : ' (differs from board.json).') + ' Model estimate only, not financial advice.' })
    ));

    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Actionable Farm Plan' }),
      el('ol', { class: 'steps' }, steps.map(function (s) {
        return el('li', null,
          el('span', { class: 'step-act', text: s.text }),
          el('div', { class: 'step-meta' },
            el('span', { class: 'pill', text: 'Cost: ' + s.cost }),
            el('span', { class: 'pill', text: 'Time: ' + s.time })
          )
        );
      }))
    ));

    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
  }

  function render() {
    app.textContent = '';
    var shell = el('div', { class: 'shell' });
    shell.appendChild(header());
    shell.appendChild(el('section', { class: 'hero' },
      el('div', null,
        el('h1', { text: 'Pre-Token Protocol Launch Radar' }),
        el('p', { text: 'Covers all ' + DATA.watchlist_size + ' watchlist protocols ($50M+ TVL) plus ' + DATA.early_size + ' early pre-token protocols below the floor, ranked by deterministic implied value with concrete farm plans.' })
      )
    ));
    shell.appendChild(kpiStrip());
    shell.appendChild(controls());
    shell.appendChild(state.tab === 'pre-token' ? boardTable() : liveTable());
    if (state.tab === 'pre-token') shell.appendChild(modelPanel());
    app.appendChild(shell);
    app.setAttribute('aria-busy', 'false');
    if (!dialog.isConnected) app.appendChild(dialog);
    if (state.selected) openDetail(state.selected);
  }

  readHash();
  render();
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && dialog.open) dialog.close();
  });
})();
