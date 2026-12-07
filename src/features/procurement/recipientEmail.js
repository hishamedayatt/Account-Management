const splitEmails = (text) => String(text || '').split(/[,;\s]+/).filter(Boolean);

export function validRecipients(text) {
  const addresses = splitEmails(text);
  return addresses.length > 0 && addresses.every((address) =>
    /^[^\s@,;<>]+@[^\s@,;<>]+\.[a-z]{2,}$/i.test(address) && !/(?:\.example|@example\.[a-z]+)$/i.test(address),
  );
}

export function mailto(to, subject, body, cc) {
  const path = encodeURIComponent(splitEmails(to).join(','));
  const query = `subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  const copy = cc ? `&cc=${encodeURIComponent(splitEmails(cc).join(','))}` : '';
  return `mailto:${path}?${query}${copy}`;
}
