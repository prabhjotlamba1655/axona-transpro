import { db } from '../db.js';

let cachedToken = null;
let tokenExpiresAt = 0;

export function getUlipConfig() {
  return db.prepare('SELECT id, mode, base_url, username, password, updated_at FROM ulip_config WHERE id = 1').get();
}

async function getLiveToken(cfg) {
  if (cachedToken && Date.now() < tokenExpiresAt) return cachedToken;
  const res = await fetch(`${cfg.base_url}/user/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: cfg.username, password: cfg.password })
  });
  const data = await res.json();
  if (!res.ok || !data?.response?.id) {
    throw new Error(data?.message || 'ULIP authentication failed');
  }
  cachedToken = data.response.id;
  tokenExpiresAt = Date.now() + 25 * 60 * 1000;
  return cachedToken;
}

async function callLiveUlip(endpoint, payload) {
  const cfg = getUlipConfig();
  if (!cfg.username || !cfg.password) {
    throw new Error('ULIP LIVE mode requires username and password in ULIP Configuration');
  }
  const token = await getLiveToken(cfg);
  const res = await fetch(`${cfg.base_url}${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.message || `ULIP ${endpoint} failed`);
  return data;
}

// 1. VAHAN (Vehicle RC, Fitness, Insurance, Permit, PUC, Blacklist)
export async function fetchVahan(vehNo) {
  const cfg = getUlipConfig();
  if (cfg.mode === 'LIVE') {
    const raw = await callLiveUlip('/vahan/01', { vehiclenumber: vehNo });
    return { source: 'LIVE_ULIP', raw };
  }

  // Sandbox realistic response for any Own or Market vehicle
  return {
    source: 'SANDBOX',
    veh_no: vehNo,
    rc_status: 'ACTIVE',
    blacklist_status: 'CLEAR (NOT BLACKLISTED)',
    owner_name: vehNo.includes('MK') ? 'Registered Market Fleet Owner' : 'TransSoft Logistics Pvt. Ltd.',
    vehicle_class: 'Heavy Goods Vehicle (HGV)',
    gvw_kg: 35000,
    documents: [
      { doc_type: 'RC', doc_no: `RC-${vehNo}`, expire_date: '2035-05-31', remark: 'Vahan Active Registration' },
      { doc_type: 'FITNESS', doc_no: `FIT-${vehNo.slice(-4)}`, expire_date: '2027-06-30', remark: 'Vahan Verified RTO' },
      { doc_type: 'INSURANCE', doc_no: `INS-${vehNo.slice(-4)}99`, expire_date: '2027-04-15', remark: 'Vahan Verified Comprehensive' },
      { doc_type: 'PERMIT', doc_no: `NP-${vehNo.slice(-4)}`, expire_date: '2027-08-20', remark: 'National Permit (Vahan)' },
      { doc_type: 'POLLUTION', doc_no: `PUC-${vehNo.slice(-4)}`, expire_date: '2027-03-10', remark: 'Vahan PUC Valid' },
      { doc_type: 'ROAD_TAX', doc_no: `TAX-${vehNo.slice(-4)}`, expire_date: '2027-03-31', remark: 'Vahan Road Tax Paid' }
    ]
  };
}

// 2. SARATHI (Driver License Verification)
export async function fetchSarathi(licenseNo, dob) {
  const cfg = getUlipConfig();
  if (cfg.mode === 'LIVE') {
    const raw = await callLiveUlip('/sarathi/01', { dlnumber: licenseNo, dob });
    return { source: 'LIVE_ULIP', raw };
  }

  return {
    source: 'SANDBOX',
    license_no: licenseNo,
    status: 'ACTIVE',
    dl_valid_upto: '2031-08-15',
    classes: ['TRANS (Heavy Transport)', 'LMV'],
    hazardous_endorsed: true,
    rto: 'RTO Verified (Sarathi)'
  };
}

// 3. FASTAG (Toll Plaza Crossings & Deductions)
export async function fetchFastagTolls(vehNo, fromDate, toDate) {
  const cfg = getUlipConfig();
  if (cfg.mode === 'LIVE') {
    const raw = await callLiveUlip('/fastag/01', { vehiclenumber: vehNo });
    return { source: 'LIVE_ULIP', raw };
  }

  return {
    source: 'SANDBOX',
    veh_no: vehNo,
    tolls: [
      { plaza: 'Khalapur Toll Plaza (NH-48)', txn_date: fromDate, amount: 840, txn_id: `FT-${vehNo.slice(-4)}-1` },
      { plaza: 'Khed Shivapur Toll Plaza', txn_date: toDate || fromDate, amount: 690, txn_id: `FT-${vehNo.slice(-4)}-2` },
      { plaza: 'Manoharabad Highway Toll', txn_date: toDate || fromDate, amount: 950, txn_id: `FT-${vehNo.slice(-4)}-3` }
    ]
  };
}

// 4. e-CHALLAN (Traffic Fines by Vehicle)
export async function fetchChallans(vehNo) {
  const cfg = getUlipConfig();
  if (cfg.mode === 'LIVE') {
    const raw = await callLiveUlip('/echallan/01', { vehiclenumber: vehNo });
    return { source: 'LIVE_ULIP', raw };
  }

  return {
    source: 'SANDBOX',
    veh_no: vehNo,
    challans: [
      {
        challan_no: `ULIP-${vehNo.slice(-4)}-2612`,
        challan_date: new Date().toISOString().slice(0, 10),
        amount: 1500,
        offence: 'PUC / Reflective Tape Check',
        location: 'NH-48 Checkpost',
        status: 'PENDING'
      }
    ]
  };
}

// 5. E-WAY BILL (Fetch EWB Details & Part-B Vehicle Update)
export async function fetchEwayBill(ewbNo) {
  const cfg = getUlipConfig();
  if (cfg.mode === 'LIVE') {
    const raw = await callLiveUlip('/ewaybill/01', { ewbNo });
    return { source: 'LIVE_ULIP', raw };
  }

  return {
    source: 'SANDBOX',
    ewb_no: ewbNo,
    status: 'ACTIVE',
    valid_upto: '2026-12-15 23:59',
    from_place: 'Mumbai',
    to_place: 'Pune',
    party_name: 'UltraTech Cement Corp',
    invoice_no: `EWB-INV-${String(ewbNo).slice(-4)}`,
    load_wt: 22.5,
    hsn_code: '2523',
    goods_desc: 'OPC 53 Grade Cement Bags',
    veh_no: 'MH-12-TR-4501'
  };
}

export async function updateEwayBillPartB(ewbNo, newVehNo, reason) {
  const cfg = getUlipConfig();
  if (cfg.mode === 'LIVE') {
    const raw = await callLiveUlip('/ewaybill/02', { ewbNo, vehicleNo: newVehNo, reasonCode: '1', reasonRem: reason });
    return { source: 'LIVE_ULIP', raw };
  }
  return {
    source: 'SANDBOX',
    ok: true,
    ewb_no: ewbNo,
    updated_veh_no: newVehNo,
    message: `Part-B updated to ${newVehNo} (Reason: ${reason || 'Transshipment'})`
  };
}
