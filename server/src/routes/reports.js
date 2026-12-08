import { Router } from 'express';
import { db } from '../db.js';

const router = Router();

function buildDateFilter(from, to, col = 't.trip_date') {
  const clauses = [];
  const params = [];
  if (from) {
    clauses.push(`${col} >= ?`);
    params.push(from);
  }
  if (to) {
    clauses.push(`${col} <= ?`);
    params.push(to);
  }
  return {
    where: clauses.length ? 'WHERE ' + clauses.join(' AND ') : '',
    params
  };
}

// Helper query that computes full financial breakdown per trip (outbound + return + expenses)
const TRIP_PNL_BASE_SQL = `
  SELECT
    t.id,
    t.trip_no,
    t.trip_date,
    t.origin,
    t.destination,
    (t.origin || ' → ' || t.destination) AS route,
    t.lr_no,
    t.inv_no,
    t.status,
    t.trip_km,
    t.load_wt,
    t.unload_wt,
    t.fuel_ltr,
    t.fuel_amt,
    t.market_veh_rent,
    t.freight_amt,
    t.holding_amt,
    t.shortage_amt,
    t.deduction_amt,
    t.received_amt,
    v.id AS veh_id,
    v.veh_no,
    v.veh_type,
    v.ownership,
    p.id AS party_id,
    p.name AS party_name,
    d.name AS driver_name,
    tr.name AS transporter_name,
    COALESCE(rt.ret_freight, 0) AS ret_freight,
    COALESCE(rt.ret_holding, 0) AS ret_holding,
    COALESCE(rt.ret_shortage, 0) AS ret_shortage,
    COALESCE(rt.ret_deduction, 0) AS ret_deduction,
    COALESCE(rt.ret_received, 0) AS ret_received,
    COALESCE(td.drop_freight, 0) AS drop_freight,
    COALESCE(td.drop_holding, 0) AS drop_holding,
    COALESCE(td.drop_shortage, 0) AS drop_shortage,
    COALESCE(td.drop_deduction, 0) AS drop_deduction,
    COALESCE(td.drop_received, 0) AS drop_received,
    COALESCE(td.drop_count, 0) AS drop_count,
    COALESCE(te.exp_amt, 0) AS trip_exp_amt
  FROM trips t
  JOIN vehicles v ON v.id = t.veh_id
  JOIN parties p ON p.id = t.party_id
  LEFT JOIN drivers d ON d.id = t.driver_id
  LEFT JOIN transporters tr ON tr.id = t.transporter_id
  LEFT JOIN (
    SELECT
      trip_id,
      SUM(freight_amt) AS ret_freight,
      SUM(holding_amt) AS ret_holding,
      SUM(shortage_amt) AS ret_shortage,
      SUM(deduction_amt) AS ret_deduction,
      SUM(received_amt) AS ret_received
    FROM return_trips
    GROUP BY trip_id
  ) rt ON rt.trip_id = t.id
  LEFT JOIN (
    SELECT
      trip_id,
      COUNT(*) AS drop_count,
      SUM(freight_amt) AS drop_freight,
      SUM(holding_amt) AS drop_holding,
      SUM(shortage_amt) AS drop_shortage,
      SUM(deduction_amt) AS drop_deduction,
      SUM(received_amt) AS drop_received
    FROM trip_drops
    GROUP BY trip_id
  ) td ON td.trip_id = t.id
  LEFT JOIN (
    SELECT trip_id, SUM(amount) AS exp_amt
    FROM trip_expenses
    GROUP BY trip_id
  ) te ON te.trip_id = t.id
`;

function computeTripRow(r) {
  const gross_freight = r.freight_amt + r.ret_freight + r.drop_freight;
  const total_holding = r.holding_amt + r.ret_holding + r.drop_holding;
  const total_shortage = r.shortage_amt + r.ret_shortage + r.drop_shortage;
  const total_deduction = r.deduction_amt + r.ret_deduction + r.drop_deduction;
  const net_revenue = gross_freight + total_holding - total_shortage - total_deduction;
  const total_received = r.received_amt + r.ret_received + r.drop_received;
  const pending_amt = Math.max(0, net_revenue - total_received);

  const direct_cost = r.fuel_amt + r.trip_exp_amt + r.market_veh_rent;
  const net_profit = net_revenue - direct_cost;
  const margin_pct = net_revenue > 0 ? (net_profit / net_revenue) * 100 : 0;
  const km_avg = r.fuel_ltr > 0 && r.trip_km > 0 ? r.trip_km / r.fuel_ltr : 0;

  return {
    ...r,
    gross_freight,
    total_holding,
    total_shortage,
    total_deduction,
    net_revenue,
    total_received,
    pending_amt,
    direct_cost,
    net_profit,
    margin_pct: Number(margin_pct.toFixed(2)),
    km_avg: Number(km_avg.toFixed(2)),
    rev_per_km: r.trip_km > 0 ? Number((net_revenue / r.trip_km).toFixed(2)) : 0,
    cost_per_km: r.trip_km > 0 ? Number((direct_cost / r.trip_km).toFixed(2)) : 0
  };
}

// 1. Trip-wise Profit & Loss
router.get('/pnl/trips', (req, res) => {
  const { from, to, veh_id, party_id, ownership } = req.query;
  const clauses = [];
  const params = [];
  if (from) { clauses.push('t.trip_date >= ?'); params.push(from); }
  if (to) { clauses.push('t.trip_date <= ?'); params.push(to); }
  if (veh_id) { clauses.push('t.veh_id = ?'); params.push(Number(veh_id)); }
  if (party_id) { clauses.push('t.party_id = ?'); params.push(Number(party_id)); }
  if (ownership) { clauses.push('v.ownership = ?'); params.push(ownership); }

  const where = clauses.length ? 'WHERE ' + clauses.join(' AND ') : '';
  const rows = db.prepare(`${TRIP_PNL_BASE_SQL} ${where} ORDER BY t.trip_date DESC, t.id DESC`).all(...params);
  const items = rows.map(computeTripRow);

  const summary = items.reduce((acc, r) => ({
    trips: acc.trips + 1,
    total_km: acc.total_km + r.trip_km,
    net_revenue: acc.net_revenue + r.net_revenue,
    fuel_amt: acc.fuel_amt + r.fuel_amt,
    trip_exp_amt: acc.trip_exp_amt + r.trip_exp_amt,
    market_veh_rent: acc.market_veh_rent + r.market_veh_rent,
    direct_cost: acc.direct_cost + r.direct_cost,
    net_profit: acc.net_profit + r.net_profit,
    pending_amt: acc.pending_amt + r.pending_amt
  }), { trips: 0, total_km: 0, net_revenue: 0, fuel_amt: 0, trip_exp_amt: 0, market_veh_rent: 0, direct_cost: 0, net_profit: 0, pending_amt: 0 });

  summary.margin_pct = summary.net_revenue > 0 ? Number(((summary.net_profit / summary.net_revenue) * 100).toFixed(2)) : 0;
  res.json({ summary, items });
});

// 2. Vehicle-wise Profit & Loss (includes maintenance cost per vehicle!)
router.get('/pnl/vehicles', (req, res) => {
  const { from, to } = req.query;
  const { where, params } = buildDateFilter(from, to, 't.trip_date');
  const rows = db.prepare(`${TRIP_PNL_BASE_SQL} ${where}`).all(...params).map(computeTripRow);

  const maintClauses = [];
  const maintParams = [];
  if (from) { maintClauses.push('maint_date >= ?'); maintParams.push(from); }
  if (to) { maintClauses.push('maint_date <= ?'); maintParams.push(to); }
  const maintWhere = maintClauses.length ? 'WHERE ' + maintClauses.join(' AND ') : '';
  const maintRows = db.prepare(`SELECT veh_id, SUM(bill_amt) AS maint_cost FROM maintenance ${maintWhere} GROUP BY veh_id`).all(...maintParams);
  const maintMap = new Map(maintRows.map(m => [m.veh_id, m.maint_cost]));

  const allVehicles = db.prepare(`
    SELECT v.*, t.name AS transporter_name
    FROM vehicles v
    LEFT JOIN transporters t ON t.id = v.transporter_id
    ORDER BY v.ownership, v.veh_no
  `).all();

  const map = new Map();
  for (const v of allVehicles) {
    const maint_cost = maintMap.get(v.id) || 0;
    map.set(v.id, {
      veh_id: v.id,
      veh_no: v.veh_no,
      veh_type: v.veh_type,
      ownership: v.ownership,
      transporter_name: v.transporter_name,
      trip_count: 0,
      total_km: 0,
      fuel_ltr: 0,
      gross_freight: 0,
      net_revenue: 0,
      fuel_amt: 0,
      trip_exp_amt: 0,
      market_veh_rent: 0,
      maint_cost,
      total_cost: maint_cost,
      net_profit: -maint_cost,
      margin_pct: 0,
      km_avg: 0
    });
  }

  for (const r of rows) {
    const v = map.get(r.veh_id);
    if (!v) continue;
    v.trip_count += 1;
    v.total_km += r.trip_km;
    v.fuel_ltr += r.fuel_ltr;
    v.gross_freight += r.gross_freight;
    v.net_revenue += r.net_revenue;
    v.fuel_amt += r.fuel_amt;
    v.trip_exp_amt += r.trip_exp_amt;
    v.market_veh_rent += r.market_veh_rent;
  }

  const items = Array.from(map.values()).map(v => {
    const total_cost = v.fuel_amt + v.trip_exp_amt + v.market_veh_rent + v.maint_cost;
    const net_profit = v.net_revenue - total_cost;
    return {
      ...v,
      total_cost,
      net_profit,
      margin_pct: v.net_revenue > 0 ? Number(((net_profit / v.net_revenue) * 100).toFixed(2)) : 0,
      km_avg: v.fuel_ltr > 0 ? Number((v.total_km / v.fuel_ltr).toFixed(2)) : 0
    };
  }).sort((a, b) => b.net_profit - a.net_profit);

  const summary = items.reduce((acc, r) => ({
    vehicles: acc.vehicles + (r.trip_count > 0 ? 1 : 0),
    total_km: acc.total_km + r.total_km,
    net_revenue: acc.net_revenue + r.net_revenue,
    total_cost: acc.total_cost + r.total_cost,
    maint_cost: acc.maint_cost + r.maint_cost,
    net_profit: acc.net_profit + r.net_profit
  }), { vehicles: 0, total_km: 0, net_revenue: 0, total_cost: 0, maint_cost: 0, net_profit: 0 });
  summary.margin_pct = summary.net_revenue > 0 ? Number(((summary.net_profit / summary.net_revenue) * 100).toFixed(2)) : 0;

  res.json({ summary, items });
});

// 3. Client-wise (Billing Party) Profit & Loss
router.get('/pnl/clients', (req, res) => {
  const { from, to } = req.query;
  const { where, params } = buildDateFilter(from, to, 't.trip_date');
  const rows = db.prepare(`${TRIP_PNL_BASE_SQL} ${where}`).all(...params).map(computeTripRow);

  const parties = db.prepare('SELECT * FROM parties ORDER BY name').all();
  const map = new Map(parties.map(p => [p.id, {
    party_id: p.id,
    party_name: p.name,
    city: p.city,
    gstin: p.gstin,
    trip_count: 0,
    total_wt: 0,
    gross_freight: 0,
    total_holding: 0,
    total_shortage_ded: 0,
    net_revenue: 0,
    total_received: 0,
    pending_amt: 0,
    direct_cost: 0,
    net_profit: 0,
    margin_pct: 0
  }]));

  for (const r of rows) {
    const c = map.get(r.party_id);
    if (!c) continue;
    c.trip_count += 1;
    c.total_wt += r.load_wt;
    c.gross_freight += r.gross_freight;
    c.total_holding += r.total_holding;
    c.total_shortage_ded += (r.total_shortage + r.total_deduction);
    c.net_revenue += r.net_revenue;
    c.total_received += r.total_received;
    c.pending_amt += r.pending_amt;
    c.direct_cost += r.direct_cost;
  }

  const items = Array.from(map.values()).map(c => {
    const net_profit = c.net_revenue - c.direct_cost;
    return {
      ...c,
      total_wt: Number(c.total_wt.toFixed(2)),
      net_profit,
      margin_pct: c.net_revenue > 0 ? Number(((net_profit / c.net_revenue) * 100).toFixed(2)) : 0
    };
  }).sort((a, b) => b.net_revenue - a.net_revenue);

  const summary = items.reduce((acc, r) => ({
    clients: acc.clients + (r.trip_count > 0 ? 1 : 0),
    net_revenue: acc.net_revenue + r.net_revenue,
    total_received: acc.total_received + r.total_received,
    pending_amt: acc.pending_amt + r.pending_amt,
    direct_cost: acc.direct_cost + r.direct_cost,
    net_profit: acc.net_profit + r.net_profit
  }), { clients: 0, net_revenue: 0, total_received: 0, pending_amt: 0, direct_cost: 0, net_profit: 0 });
  summary.margin_pct = summary.net_revenue > 0 ? Number(((summary.net_profit / summary.net_revenue) * 100).toFixed(2)) : 0;

  res.json({ summary, items });
});

// 4. Route-wise (Origin -> Destination) Profit & Loss
router.get('/pnl/routes', (req, res) => {
  const { from, to } = req.query;
  const { where, params } = buildDateFilter(from, to, 't.trip_date');
  const rows = db.prepare(`${TRIP_PNL_BASE_SQL} ${where}`).all(...params).map(computeTripRow);

  const map = new Map();
  for (const r of rows) {
    const key = `${r.origin.trim()} → ${r.destination.trim()}`;
    if (!map.has(key)) {
      map.set(key, {
        route: key,
        origin: r.origin.trim(),
        destination: r.destination.trim(),
        trip_count: 0,
        total_km: 0,
        net_revenue: 0,
        fuel_amt: 0,
        trip_exp_amt: 0,
        market_veh_rent: 0,
        direct_cost: 0,
        net_profit: 0
      });
    }
    const rt = map.get(key);
    rt.trip_count += 1;
    rt.total_km += r.trip_km;
    rt.net_revenue += r.net_revenue;
    rt.fuel_amt += r.fuel_amt;
    rt.trip_exp_amt += r.trip_exp_amt;
    rt.market_veh_rent += r.market_veh_rent;
    rt.direct_cost += r.direct_cost;
    rt.net_profit += r.net_profit;
  }

  const items = Array.from(map.values()).map(rt => ({
    ...rt,
    avg_km: rt.trip_count > 0 ? Math.round(rt.total_km / rt.trip_count) : 0,
    avg_revenue: rt.trip_count > 0 ? Math.round(rt.net_revenue / rt.trip_count) : 0,
    avg_profit: rt.trip_count > 0 ? Math.round(rt.net_profit / rt.trip_count) : 0,
    margin_pct: rt.net_revenue > 0 ? Number(((rt.net_profit / rt.net_revenue) * 100).toFixed(2)) : 0
  })).sort((a, b) => b.net_profit - a.net_profit);

  const summary = items.reduce((acc, r) => ({
    routes: acc.routes + 1,
    trips: acc.trips + r.trip_count,
    net_revenue: acc.net_revenue + r.net_revenue,
    direct_cost: acc.direct_cost + r.direct_cost,
    net_profit: acc.net_profit + r.net_profit
  }), { routes: 0, trips: 0, net_revenue: 0, direct_cost: 0, net_profit: 0 });
  summary.margin_pct = summary.net_revenue > 0 ? Number(((summary.net_profit / summary.net_revenue) * 100).toFixed(2)) : 0;

  res.json({ summary, items });
});

// 5. Company Balance Sheet & Overall P&L
router.get('/balance-sheet', (req, res) => {
  const { from, to } = req.query;
  const tripFilter = buildDateFilter(from, to, 't.trip_date');
  const rows = db.prepare(`${TRIP_PNL_BASE_SQL} ${tripFilter.where}`).all(...tripFilter.params).map(computeTripRow);

  const maintFilter = buildDateFilter(from, to, 'maint_date');
  const maintTotal = db.prepare(`SELECT COALESCE(SUM(bill_amt), 0) AS total, COALESCE(SUM(paid_amt), 0) AS paid FROM maintenance ${maintFilter.where}`).get(...maintFilter.params);

  const nonTripClauses = ['trip_id IS NULL'];
  const nonTripParams = [];
  if (from) { nonTripClauses.push('exp_date >= ?'); nonTripParams.push(from); }
  if (to) { nonTripClauses.push('exp_date <= ?'); nonTripParams.push(to); }
  const nonTripExp = db.prepare(`SELECT COALESCE(SUM(amount), 0) AS total FROM trip_expenses WHERE ${nonTripClauses.join(' AND ')}`).get(...nonTripParams).total;

  const tyreClauses = ["tx_type = 'INWARD'"];
  const tyreParams = [];
  if (from) { tyreClauses.push('tx_date >= ?'); tyreParams.push(from); }
  if (to) { tyreClauses.push('tx_date <= ?'); tyreParams.push(to); }
  const tyreTotal = db.prepare(`SELECT COALESCE(SUM(qty * unit_cost), 0) AS total FROM tyre_stock WHERE ${tyreClauses.join(' AND ')}`).get(...tyreParams).total;

  const totals = rows.reduce((acc, r) => ({
    outbound_freight: acc.outbound_freight + r.freight_amt,
    return_freight: acc.return_freight + r.ret_freight,
    holding: acc.holding + r.total_holding,
    shortage_deduction: acc.shortage_deduction + r.total_shortage + r.total_deduction,
    net_revenue: acc.net_revenue + r.net_revenue,
    fuel_cost: acc.fuel_cost + r.fuel_amt,
    trip_expenses: acc.trip_expenses + r.trip_exp_amt,
    market_hire: acc.market_hire + r.market_veh_rent,
    receivables: acc.receivables + r.pending_amt
  }), {
    outbound_freight: 0, return_freight: 0, holding: 0, shortage_deduction: 0,
    net_revenue: 0, fuel_cost: 0, trip_expenses: 0, market_hire: 0, receivables: 0
  });

  const gross_profit = totals.net_revenue - (totals.fuel_cost + totals.trip_expenses + totals.market_hire);
  const indirect_expenses = maintTotal.total + nonTripExp;
  const net_profit = gross_profit - indirect_expenses;

  const cashBank = db.prepare("SELECT name, open_bal FROM ledger_accounts WHERE category = 'GENERAL'").all();

  res.json({
    income: {
      outbound_freight: totals.outbound_freight,
      return_freight: totals.return_freight,
      holding: totals.holding,
      less_shortage_deduction: totals.shortage_deduction,
      net_operating_revenue: totals.net_revenue
    },
    direct_costs: {
      fuel_cost: totals.fuel_cost,
      trip_expenses: totals.trip_expenses,
      market_vehicle_hire: totals.market_hire,
      total_direct_costs: totals.fuel_cost + totals.trip_expenses + totals.market_hire
    },
    gross_profit,
    indirect_expenses: {
      vehicle_maintenance: maintTotal.total,
      office_and_non_trip_exp: nonTripExp,
      total_indirect: indirect_expenses
    },
    net_profit,
    balance_sheet_items: {
      party_receivables: totals.receivables,
      maintenance_payable: maintTotal.total - maintTotal.paid,
      tyre_inventory_purchased: tyreTotal,
      cash_and_bank_accounts: cashBank
    }
  });
});

// 6. Receivables & Payables Ageing (0-30, 31-60, 61-90, 90+ days)
router.get('/ageing', (req, res) => {
  const rows = db.prepare(`${TRIP_PNL_BASE_SQL}`).all().map(computeTripRow);
  const now = new Date();

  const bucketOf = (dateStr) => {
    const d = new Date(dateStr);
    const days = Math.max(0, Math.floor((now - d) / (1000 * 60 * 60 * 24)));
    if (days <= 30) return 'b0_30';
    if (days <= 60) return 'b31_60';
    if (days <= 90) return 'b61_90';
    return 'b90_plus';
  };

  // Client Receivables Ageing
  const clientMap = new Map();
  for (const r of rows) {
    if (r.pending_amt <= 0) continue;
    if (!clientMap.has(r.party_id)) {
      clientMap.set(r.party_id, {
        name: r.party_name,
        b0_30: 0, b31_60: 0, b61_90: 0, b90_plus: 0, total: 0
      });
    }
    const c = clientMap.get(r.party_id);
    const b = bucketOf(r.trip_date);
    c[b] += r.pending_amt;
    c.total += r.pending_amt;
  }

  // Market Transporter Payables Ageing (Market Rent - Paid in Entrybook)
  const paidRows = db.prepare(`
    SELECT debit_account AS transporter_name, SUM(amount) AS paid
    FROM entrybook
    GROUP BY debit_account
  `).all();
  const paidMap = new Map(paidRows.map(p => [p.transporter_name, p.paid]));

  const transMap = new Map();
  for (const r of rows) {
    if (r.market_veh_rent <= 0 || !r.transporter_name) continue;
    if (!transMap.has(r.transporter_name)) {
      transMap.set(r.transporter_name, {
        name: r.transporter_name,
        total_rent: 0,
        paid: paidMap.get(r.transporter_name) || 0,
        b0_30: 0, b31_60: 0, b61_90: 0, b90_plus: 0
      });
    }
    const t = transMap.get(r.transporter_name);
    t.total_rent += r.market_veh_rent;
    t[bucketOf(r.trip_date)] += r.market_veh_rent;
  }

  const payables = Array.from(transMap.values()).map(t => {
    const pending = Math.max(0, t.total_rent - t.paid);
    return {
      name: t.name,
      total_rent: t.total_rent,
      paid: t.paid,
      total: pending,
      b0_30: Math.min(pending, t.b0_30),
      b31_60: pending > t.b0_30 ? Math.min(pending - t.b0_30, t.b31_60) : 0,
      b61_90: 0,
      b90_plus: 0
    };
  }).filter(t => t.total > 0);

  res.json({
    receivables: Array.from(clientMap.values()).sort((a, b) => b.total - a.total),
    payables: payables.sort((a, b) => b.total - a.total)
  });
});

export default router;
