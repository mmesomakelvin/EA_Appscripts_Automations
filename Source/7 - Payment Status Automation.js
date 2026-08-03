const PAYMENT_STATUS_PROGRAM_FEE = 175000;

function paymentStatusNormalizeEmail_(value) {
  return String(value || '').trim().toLowerCase();
}

function paymentStatusParseAmount_(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0 ? value : 0;
  }

  const cleaned = String(value || '').replace(/[^0-9.-]/g, '');
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function paymentStatusCalculateSummary_(amountPayable, installments) {
  const payable = paymentStatusParseAmount_(amountPayable) || PAYMENT_STATUS_PROGRAM_FEE;
  const totalPaid = (installments || []).reduce(
    (sum, value) => sum + paymentStatusParseAmount_(value),
    0
  );

  return {
    amountPayable: payable,
    totalPaid,
    amountPending: Math.max(payable - totalPaid, 0),
    paymentType: totalPaid >= payable ? 'Full Payment' : 'Partial Payment',
  };
}

function paymentStatusValidateRecord_(record) {
  if (String(record.paymentStatus || '').trim().toLowerCase() !== 'paid') {
    return { eligible: false, reason: 'not_paid' };
  }
  if (!paymentStatusNormalizeEmail_(record.email)) {
    return { eligible: false, reason: 'missing_email' };
  }
  if (paymentStatusParseAmount_(record.amountPaid) <= 0) {
    return { eligible: false, reason: 'missing_amount' };
  }
  if (!String(record.paymentInfo || '').trim()) {
    return { eligible: false, reason: 'missing_payment_info' };
  }

  return { eligible: true, reason: '' };
}
