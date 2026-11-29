import { useState, useEffect } from 'react'
import { getOrders, getOrder, getSettings } from '../api/client'
import { fmtDate, fmtMoney, statusBadgeClass } from '../utils'
import Modal from './Modal'
import { buildReceiptData, printBluetooth, printUSB, printViaService } from '../utils/printUtils'
import { loadPrintSettings } from '../utils/printSettings'

export default function Billing() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [detail, setDetail] = useState(null)
  const [printModal, setPrintModal] = useState(false)
  const [printStatus, setPrintStatus] = useState('')   // '', 'printing', 'done', 'error'
  const [printError, setPrintError] = useState('')
  const [printCfg, setPrintCfg] = useState(loadPrintSettings)
  const [printing, setPrinting] = useState(false)
  const [shopName, setShopName] = useState('')

  useEffect(() => {
    getOrders().then(setOrders).finally(() => setLoading(false))
    getSettings().then(s => setShopName(s.shopName || '')).catch(() => {})
  }, [])

  const filtered = orders.filter(o =>
    !search || o.id.toLowerCase().includes(search.toLowerCase()) || o.custName.toLowerCase().includes(search.toLowerCase())
  )

  async function openBill(id) {
    const o = await getOrder(id)
    setDetail(o)
  }

  function openPrintOptions() {
    setPrintCfg(loadPrintSettings())
    setPrintStatus('')
    setPrintError('')
    setPrintModal(true)
  }

  // Called by the main Print button — goes directly to the saved default mode
  async function handlePrint() {
    const cfg = { ...loadPrintSettings(), shopName }
    setPrintCfg(cfg)
    setPrinting(true)
    try {
      if (cfg.defaultMode === 'bluetooth') {
        setPrintModal(true)
        setPrintStatus('printing')
        setPrintError('')
        try {
          const data = await buildReceiptData(detail, fmtDate, fmtMoney, cfg)
          await printBluetooth(data)
          setPrintStatus('done')
        } catch (e) {
          setPrintStatus('error')
          setPrintError(e.message || 'Bluetooth print failed')
        }
      } else if (cfg.defaultMode === 'usb') {
        setPrintModal(true)
        setPrintStatus('printing')
        setPrintError('')
        try {
          const data = await buildReceiptData(detail, fmtDate, fmtMoney, cfg)
          await printUSB(data)
          setPrintStatus('done')
        } catch (e) {
          setPrintStatus('error')
          setPrintError(e.message || 'USB print failed')
        }
      } else if (cfg.defaultMode === 'service') {
        setPrintModal(true)
        setPrintStatus('printing')
        setPrintError('')
        try {
          const data = await buildReceiptData(detail, fmtDate, fmtMoney, cfg)
          await printViaService(data, cfg.billPrinterName, cfg.serviceUrl)
          setPrintStatus('done')
        } catch (e) {
          setPrintStatus('error')
          setPrintError(e.message || 'Print service error')
        }
      } else {
        // normal — open print window directly, no modal needed
        printNormalWith(cfg)
      }
    } finally {
      setPrinting(false)
    }
  }

  async function sendWhatsApp() {
    if (!detail) return
    const phone = (detail.mobile || '').replace(/\D/g, '')
    if (!phone) { alert('No mobile number for this customer'); return }
    const num = phone.length === 10 ? '91' + phone : phone
    const displayName = shopName || 'WashMitra'

    // Load html2pdf.js once
    if (!window.html2pdf) {
      await new Promise((resolve, reject) => {
        const s = document.createElement('script')
        s.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js'
        s.onload = resolve
        s.onerror = () => reject(new Error('Failed to load PDF library'))
        document.head.appendChild(s)
      })
    }

    const itemsHtml = (detail.items || []).map(i =>
      `<tr><td style="padding:4px 8px;border-bottom:1px solid #eee">${i.productName} x${i.qty}</td><td style="padding:4px 8px;border-bottom:1px solid #eee;text-align:right">Rs.${i.amount}</td></tr>`
    ).join('')

    const html = `
      <div style="font-family:Arial;max-width:320px;margin:0 auto;padding:16px;font-size:13px">
        <h2 style="text-align:center;margin:0 0 4px;font-size:18px">${displayName}</h2>
        <p style="text-align:center;color:#666;margin:0 0 12px;font-size:12px">Tax Invoice</p>
        <hr style="border:none;border-top:1px solid #ddd;margin:8px 0">
        <table style="width:100%;font-size:12px;margin-bottom:4px">
          <tr><td style="padding:3px 0;color:#666">Invoice No</td><td style="text-align:right;font-weight:700">${detail.id}</td></tr>
          <tr><td style="padding:3px 0;color:#666">Date</td><td style="text-align:right">${fmtDate(detail.entryDate)}</td></tr>
          <tr><td style="padding:3px 0;color:#666">Customer</td><td style="text-align:right">${detail.custName}</td></tr>
          <tr><td style="padding:3px 0;color:#666">Mobile</td><td style="text-align:right">${detail.mobile || ''}</td></tr>
          <tr><td style="padding:3px 0;color:#666">Delivery</td><td style="text-align:right">${fmtDate(detail.deliveryDate)}</td></tr>
        </table>
        <hr style="border:none;border-top:1px solid #ddd;margin:8px 0">
        <table style="width:100%;font-size:12px">${itemsHtml}</table>
        <hr style="border:none;border-top:1px solid #ddd;margin:8px 0">
        <table style="width:100%;font-size:13px">
          <tr><td style="padding:3px 0;font-weight:700">Total</td><td style="text-align:right;font-weight:700">Rs.${detail.total}</td></tr>
          ${detail.discount > 0 ? `<tr><td style="padding:3px 0;color:#e67e22">Discount</td><td style="text-align:right;color:#e67e22">-Rs.${detail.discount}</td></tr>` : ''}
          <tr><td style="padding:3px 0">Received</td><td style="text-align:right">Rs.${detail.advance}</td></tr>
        </table>
        <div style="background:#000;color:#fff;padding:8px 10px;display:flex;justify-content:space-between;font-weight:700;font-size:14px;margin-top:6px;border-radius:4px">
          <span>Balance Due</span><span>Rs.${detail.balance}</span>
        </div>
        <p style="text-align:center;color:#888;font-size:11px;margin-top:10px">Payment: ${detail.payMode || ''}</p>
        <p style="text-align:center;color:#aaa;font-size:10px;margin-top:4px">Thank you for choosing ${displayName}!</p>
      </div>`

    const container = document.createElement('div')
    container.innerHTML = html
    document.body.appendChild(container)

    try {
      const blob = await window.html2pdf().from(container).set({
        margin: [4, 2, 4, 2],
        filename: `Invoice-${detail.id}.pdf`,
        html2canvas: { scale: 2 },
        jsPDF: { unit: 'mm', format: [80, 200], orientation: 'portrait' }
      }).outputPdf('blob')

      const file = new File([blob], `Invoice-${detail.id}.pdf`, { type: 'application/pdf' })

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: `Invoice ${detail.id}`, text: `Invoice from ${displayName}` })
      } else {
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url; a.download = `Invoice-${detail.id}.pdf`; a.click()
        URL.revokeObjectURL(url)
        setTimeout(() => window.open(`https://wa.me/${num}?text=${encodeURIComponent(`Invoice ${detail.id} from ${displayName} - PDF attached separately`)}`, '_blank'), 500)
      }
    } finally {
      document.body.removeChild(container)
    }
  }

  function printNormalWith(cfg) {
    if (!detail) return
    const { paperSize, showLogo, footerText, copies, barcode: showBarcode, shopName: sName } = cfg
    const displayName = sName || shopName || 'WashMitra'
    const pageW = paperSize === '58' ? '58mm' : '80mm'
    const logoHtml = showLogo ? `<div style="text-align:center"><img src="/logo.jpg" style="height:40px;object-fit:contain" /></div>` : ''
    const copyCount = Math.max(1, Math.min(3, Number(copies) || 1))
    const barcodeVal  = detail.id
    const barcodeHtml = showBarcode !== false
      ? `<div style="text-align:center;margin:4px 0 2px"><svg class="barcode-sv"></svg></div>` : ''

    let bodyHtml = ''
    for (let c = 0; c < copyCount; c++) {
      bodyHtml += `
      <div class="copy" style="${c > 0 ? 'border-top:2px dashed #000;margin-top:10px;padding-top:8px' : ''}">
        ${logoHtml}
        <h2>${displayName}</h2>
        <p style="text-align:center;font-size:13px">Tax Invoice</p>
        <hr>
        <div class="row"><span>Invoice No:</span><strong>${detail.id}</strong></div>
        <div class="row"><span>Date:</span><span>${fmtDate(detail.entryDate)}</span></div>
        <div class="row"><span>Customer:</span><span>${detail.custName}</span></div>
        <div class="row"><span>Mobile:</span><span>${detail.mobile || ''}</span></div>
        <div class="row"><span>Delivery:</span><span>${fmtDate(detail.deliveryDate)}</span></div>
        ${barcodeHtml}
        <hr>
        ${(detail.items || []).map(i => `<div class="row"><span>${i.productName} ×${i.qty}</span><span>Rs.${i.amount}</span></div>`).join('')}
        <hr>
        <div class="row"><span>Booking Amt:</span><strong>Rs.${detail.total}</strong></div>
        ${detail.discount > 0 ? `<div class="row"><span>Discount:</span><span>-Rs.${detail.discount}</span></div>` : ''}
        <div class="row"><span>Received:</span><span>Rs.${detail.advance}</span></div>
        <div class="total"><span>Balance Due:</span><span>Rs.${detail.balance}</span></div>
        <p style="text-align:center;margin-top:6px;font-size:13px">Payment: ${detail.payMode || ''}</p>
        <p style="text-align:center;font-size:12px;margin-top:4px">${footerText}</p>
      </div>`
    }

    const w = window.open('', '_blank')
    const barcodeInit = showBarcode !== false ? `
      <script src="https://cdn.jsdelivr.net/npm/jsbarcode@3.11.5/dist/JsBarcode.all.min.js"><\/script>
      <script>document.querySelectorAll(".barcode-sv").forEach(el=>JsBarcode(el,"${barcodeVal}",{format:"CODE128",width:2.5,height:50,displayValue:true,fontSize:12,margin:4}));<\/script>
    ` : ''
    w.document.write(`<html><head><title>Invoice ${detail.id}</title>
    <style>
      *{box-sizing:border-box;margin:0;padding:0}
      body{font-family:Arial;width:100%;padding:3mm 3mm 0 3mm;font-size:14px}
      h2{text-align:center;font-size:18px;margin:4px 0 2px}
      .row{display:flex;justify-content:space-between;padding:3px 0}
      .total{background:#000;color:#fff;padding:8px 10px;display:flex;justify-content:space-between;font-weight:700;margin-top:2px;font-size:15px}
      hr{border:none;border-top:1px dashed #ccc;margin:5px 0}
      svg{display:block;width:100%}
      @media print{
        @page{size:auto;margin:0}
        html,body{margin:0;padding:0;overflow:hidden}
        body{padding:3mm 3mm 0 3mm;transform:rotate(180deg);transform-origin:50% 50%}
        .copy:last-child p:last-child{margin-bottom:0;padding-bottom:0}
      }
    </style>
    </head><body>${bodyHtml}
    ${barcodeInit}
    <script>
      window.addEventListener('load', () => {
        const h = document.body.scrollHeight;
        document.body.style.height = h + 'px';
        setTimeout(() => { window.print(); window.close(); }, 300);
      });
    <\/script></body></html>`)
    setPrintModal(false)
  }

  function printNormal() { printNormalWith({ ...printCfg, shopName }) }

  async function doPrintBluetooth() {
    setPrintStatus('printing')
    setPrintError('')
    try {
      const data = await buildReceiptData(detail, fmtDate, fmtMoney, { ...printCfg, shopName })
      await printBluetooth(data)
      setPrintStatus('done')
    } catch (e) {
      setPrintStatus('error')
      setPrintError(e.message || 'Bluetooth print failed')
    }
  }

  async function doPrintUSB() {
    setPrintStatus('printing')
    setPrintError('')
    try {
      const data = await buildReceiptData(detail, fmtDate, fmtMoney, { ...printCfg, shopName })
      await printUSB(data)
      setPrintStatus('done')
    } catch (e) {
      setPrintStatus('error')
      setPrintError(e.message || 'USB print failed')
    }
  }

  async function doPrintService() {
    setPrintStatus('printing')
    setPrintError('')
    try {
      const cfg = { ...printCfg, shopName }
      const data = await buildReceiptData(detail, fmtDate, fmtMoney, cfg)
      await printViaService(data, cfg.billPrinterName, cfg.serviceUrl)
      setPrintStatus('done')
    } catch (e) {
      setPrintStatus('error')
      setPrintError(e.message || 'Print service error')
    }
  }

  if (loading) return <div className="loading">Loading...</div>

  return (
    <>
      <div className="page-header">
        <div><h2>Billing</h2><p>View and print invoices</p></div>
      </div>
      <div className="search-bar">
        <div className="search-input-wrap">
          <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input className="search-input" placeholder="Search by receipt or customer..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
      </div>
      <div className="panel">
        <div className="table-wrap">
          <table>
            <thead><tr><th>Receipt</th><th>Date</th><th>Customer</th><th>Total</th><th>Advance</th><th>Balance</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {filtered.map(o => (
                <tr key={o.id}>
                  <td><strong style={{ color: 'var(--blue)' }}>{o.id}</strong></td>
                  <td>{fmtDate(o.entryDate)}</td>
                  <td>{o.custName}</td>
                  <td style={{ fontWeight: 700 }}>{fmtMoney(o.total)}</td>
                  <td>{fmtMoney(o.advance)}</td>
                  <td style={{ color: o.balance > 0 ? 'var(--red)' : 'var(--green)', fontWeight: 600 }}>{fmtMoney(o.balance)}</td>
                  <td><span className={`badge ${statusBadgeClass(o.status)}`}>{o.status}</span></td>
                  <td><button className="btn btn-outline btn-sm" onClick={() => openBill(o.id)}>🖨 Invoice</button></td>
                </tr>
              ))}
              {!filtered.length && <tr><td colSpan={8} style={{ textAlign: 'center', padding: 20, color: 'var(--gray400)' }}>No records</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={!!detail} title={`Invoice — ${detail?.id}`} onClose={() => setDetail(null)}
        footer={<>
          <div style={{ display: 'flex', gap: 2 }}>
            <button className="btn btn-primary" style={{ borderRadius: '7px 0 0 7px' }} onClick={handlePrint} disabled={printing}>
              <svg viewBox="0 0 24 24"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
              {printing ? 'Printing...' : 'Print'}
            </button>
            <button className="btn btn-primary" style={{ borderRadius: '0 7px 7px 0', padding: '7px 9px', borderLeft: '1px solid rgba(255,255,255,.25)' }}
              title="More print options" onClick={openPrintOptions}>
              <svg viewBox="0 0 24 24" style={{ width: 14, height: 14, stroke: 'currentColor', fill: 'none', strokeWidth: 2.5, strokeLinecap: 'round', strokeLinejoin: 'round' }}>
                <polyline points="6 9 12 15 18 9"/>
              </svg>
            </button>
          </div>
          <button className="btn btn-outline" style={{ color: '#25D366', borderColor: '#25D366' }} onClick={sendWhatsApp}>
            <svg viewBox="0 0 24 24" style={{ width: 16, height: 16, fill: '#25D366' }}>
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
            </svg>
            WhatsApp
          </button>
          <button className="btn btn-outline" onClick={() => setDetail(null)}>Close</button>
        </>}>
        {detail && (
          <div className="receipt">
            <div className="receipt-logo">
              <img src="/logo.jpg" alt="WashMitra" style={{ height: 40, objectFit: 'contain', display: 'block', margin: '0 auto 4px' }} />
              <h2>WashMitra</h2>
              <p>Tax Invoice</p>
            </div>
            <hr className="receipt-divider" />
            <div className="receipt-row"><span>Invoice No</span><strong>{detail.id}</strong></div>
            <div className="receipt-row"><span>Date</span><span>{fmtDate(detail.entryDate)}</span></div>
            <div className="receipt-row"><span>Customer</span><span>{detail.custName}</span></div>
            <div className="receipt-row"><span>Mobile</span><span>{detail.mobile}</span></div>
            <div className="receipt-row"><span>Delivery Date</span><span>{fmtDate(detail.deliveryDate)}</span></div>
            <hr className="receipt-divider" />
            {(detail.items || []).map((it, i) => (
              <div className="receipt-row" key={i}><span>{it.productName} ×{it.qty}</span><span>{fmtMoney(it.amount)}</span></div>
            ))}
            <hr className="receipt-divider" />
            <div className="receipt-row"><span>Booking Amount</span><strong>{fmtMoney(detail.total)}</strong></div>
            {detail.discount > 0 && <div className="receipt-row"><span>Discount</span><span style={{ color: 'var(--orange)' }}>-{fmtMoney(detail.discount)}</span></div>}
            <div className="receipt-row"><span>Received (Advance)</span><span style={{ color: 'var(--teal)' }}>{fmtMoney(detail.advance)}</span></div>
            <div className="receipt-total"><span>Balance Due</span><span>{fmtMoney(detail.balance)}</span></div>
            <div style={{ marginTop: 10, fontSize: 11, color: 'var(--gray400)' }}>Payment: {detail.payMode}</div>
          </div>
        )}
      </Modal>

      {/* Print Options Modal */}
      <Modal open={printModal} title="Print Options" onClose={() => setPrintModal(false)}
        footer={<>
          <a href="/settings" className="btn btn-outline" style={{ fontSize: 12 }}
            onClick={() => setPrintModal(false)}>
            <svg viewBox="0 0 24 24" style={{ width: 14, height: 14, stroke: 'currentColor', fill: 'none', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }}>
              <circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
            </svg>
            Print Settings
          </a>
          <button className="btn btn-outline" onClick={() => setPrintModal(false)}>Cancel</button>
        </>}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>

          {/* Current settings summary */}
          <div style={{ padding: '8px 12px', background: 'var(--gray50)', borderRadius: 8, fontSize: 12, color: 'var(--gray600)', display: 'flex', gap: 16, flexWrap: 'wrap' }}>
            <span>Paper: <strong>{printCfg.paperSize}mm</strong></span>
            <span>Copies: <strong>{printCfg.copies}</strong></span>
            <span>Logo: <strong>{printCfg.showLogo ? 'On' : 'Off'}</strong></span>
            <span style={{ marginLeft: 'auto', color: 'var(--blue)', fontWeight: 600 }}>
              Default: {printCfg.defaultMode === 'bluetooth' ? 'Bluetooth' : printCfg.defaultMode === 'usb' ? 'USB/OTG' : printCfg.defaultMode === 'service' ? 'Service' : 'Normal'}
            </span>
          </div>

          {/* Normal Print */}
          <button className="btn btn-outline" style={{ justifyContent: 'flex-start', padding: '12px 16px', textAlign: 'left' }} onClick={printNormal}>
            <svg viewBox="0 0 24 24" style={{ width: 22, height: 22, flexShrink: 0, stroke: 'var(--blue)', fill: 'none', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }}>
              <polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>
            </svg>
            <div>
              <div style={{ fontWeight: 700 }}>Normal Print</div>
              <div style={{ fontSize: 11, color: 'var(--gray400)', marginTop: 2 }}>Desktop / network printer via browser</div>
            </div>
          </button>

          {/* USB / OTG Print */}
          <button className="btn btn-outline" style={{ justifyContent: 'flex-start', padding: '12px 16px', textAlign: 'left' }}
            onClick={doPrintUSB} disabled={printStatus === 'printing'}>
            <svg viewBox="0 0 24 24" style={{ width: 22, height: 22, flexShrink: 0, stroke: 'var(--teal)', fill: 'none', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }}>
              <path d="M12 22V8"/><path d="M5 12H2a10 10 0 0 0 20 0h-3"/><path d="M12 2v4"/><path d="M9 5h6"/>
            </svg>
            <div>
              <div style={{ fontWeight: 700 }}>USB / OTG Thermal Print</div>
              <div style={{ fontSize: 11, color: 'var(--gray400)', marginTop: 2 }}>USB thermal printer via OTG cable (Chrome required)</div>
            </div>
          </button>

          {/* Bluetooth Print */}
          <button className="btn btn-outline" style={{ justifyContent: 'flex-start', padding: '12px 16px', textAlign: 'left' }}
            onClick={doPrintBluetooth} disabled={printStatus === 'printing'}>
            <svg viewBox="0 0 24 24" style={{ width: 22, height: 22, flexShrink: 0, stroke: 'var(--purple)', fill: 'none', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }}>
              <polyline points="6.5 6.5 17.5 17.5 12 23 12 1 17.5 6.5 6.5 17.5"/>
            </svg>
            <div>
              <div style={{ fontWeight: 700 }}>Bluetooth Thermal Print</div>
              <div style={{ fontSize: 11, color: 'var(--gray400)', marginTop: 2 }}>BLE thermal printer (Chrome on Android / Desktop)</div>
            </div>
          </button>

          {/* Service (silent Windows) Print */}
          <button className="btn btn-outline" style={{ justifyContent: 'flex-start', padding: '12px 16px', textAlign: 'left' }}
            onClick={doPrintService} disabled={printStatus === 'printing'}>
            <svg viewBox="0 0 24 24" style={{ width: 22, height: 22, flexShrink: 0, stroke: 'var(--orange)', fill: 'none', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }}>
              <rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>
            </svg>
            <div>
              <div style={{ fontWeight: 700 }}>Silent Print (Service)</div>
              <div style={{ fontSize: 11, color: 'var(--gray400)', marginTop: 2 }}>Windows printer via local service — no dialog</div>
            </div>
          </button>

          {/* Status feedback */}
          {printStatus === 'printing' && (
            <div style={{ padding: '10px 14px', background: 'var(--blue-lt)', borderRadius: 8, fontSize: 13, color: 'var(--blue)' }}>
              Sending to printer...
            </div>
          )}
          {printStatus === 'done' && (
            <div style={{ padding: '10px 14px', background: 'var(--green-lt)', borderRadius: 8, fontSize: 13, color: 'var(--green)' }}>
              Printed successfully!
            </div>
          )}
          {printStatus === 'error' && (
            <div style={{ padding: '10px 14px', background: 'var(--red-lt)', borderRadius: 8, fontSize: 13, color: 'var(--red)' }}>
              {printError}
            </div>
          )}
        </div>
      </Modal>
    </>
  )
}
