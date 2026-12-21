/**
 * Textos legibles para los movimientos. Los correos del banco traen
 * descripciones genéricas ("Consumo Tarjeta de Crédito Produbanco") y nombres
 * en mayúsculas; aquí se elige el dato útil y se escribe normal.
 */
const GENERIC = /^(consumo|anulaci[oó]n|transferencia acreditada|transferencia enviada(?: - cuenta de origen|\s*$)|pago de servicio|deuna)/i;
const NOISE = /^(rv:|nro comprobante|n.mero de documento|desconocido|solicitado este)/i;

export const UNCATEGORIZED = 'Por Clasificar';

export function categoryLabel(name) {
  if (!name || name === UNCATEGORIZED) return 'Sin clasificar';
  return name === 'Hipoteca' ? 'Terreno' : name;
}

function sentence(text) {
  const s = text
    .replace(/^(dlocal|pmz -|ptp -|cer -|pgp|lemsqzy)\s+/i, '')
    .replace(/\s+(mr|s\.?\s?a\.?\s?s?\.?|cia\.? ltda\.?.*)$/i, '')
    .replace(/\.com\S*.*$/i, '')
    .replace(/\s+(quito|guayaquil|cumbaya)?\s*EC$/i, '')
    .replace(/xempleadosx$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (/^pago anticipo quincenal/i.test(s)) return 'Quincena';
  if (/^rol de pago/i.test(s)) return 'Sueldo';
  if (/^uber eats/i.test(s)) return 'Uber Eats';
  if (/^uber/i.test(s)) return 'Uber';
  return s.split(' ').map(w => (w.length > 1 && w === w.toUpperCase() ? w[0] + w.slice(1).toLowerCase() : w)).join(' ')
    .replace(/^\p{Ll}/u, c => c.toUpperCase());
}

export function txTitle(tx) {
  const desc = (tx.Descripción || '').trim();
  const shop = (tx.Comercio || '').trim();
  const usefulShop = shop && !NOISE.test(shop) && shop.toLowerCase() !== 'desconocido';
  if (/^pago tarjeta/i.test(desc)) return /diners/i.test(`${desc} ${shop}`) ? 'Pago Diners' : /mastercard|produbanco/i.test(`${desc} ${shop}`) ? 'Pago Mastercard' : 'Pago de tarjeta';
  if ((GENERIC.test(desc) || NOISE.test(desc) || !desc)) return usefulShop ? sentence(shop) : 'Transferencia';
  return sentence(desc.replace(/^(transferencia enviada|consumo tc|deuna) - /i, '')) || 'Movimiento';
}

/**
 * A quién se pagó (o quién te pagó) en una transferencia, cuando el título
 * muestra el motivo y no el nombre: 'A Doris Romero' bajo 'Indrive'.
 */
const TRANSFER = /^(transferencia|deuna|rv:|nro comprobante)/i;
export function txCounterparty(tx) {
  const desc = (tx.Descripción || '').trim();
  const shop = (tx.Comercio || '').trim();
  if (/cuenta propia/i.test(desc) || !shop || NOISE.test(shop) || shop.toLowerCase() === 'desconocido' || !TRANSFER.test(desc)) return '';
  const name = sentence(shop);
  const key = (x) => x.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
  const title = key(txTitle(tx));
  if (!name || title.includes(key(name)) || key(name).includes(title)) return '';
  return `${Number(tx.Monto) < 0 ? 'A' : 'De'} ${name}`;
}

/** 'Hoy, lunes 21' · 'Ayer, domingo 20' · 'Viernes 11 de diciembre' */
export function dayLabel(ymd, today) {
  if (!ymd) return 'Sin fecha';
  const at = (s) => new Date(`${s}T12:00:00`);
  const diff = Math.round((at(today) - at(ymd)) / 86400000);
  const d = at(ymd);
  const weekday = d.toLocaleDateString('es', { weekday: 'long' });
  if (diff === 0) return `Hoy, ${weekday} ${d.getDate()}`;
  if (diff === 1) return `Ayer, ${weekday} ${d.getDate()}`;
  const long = d.toLocaleDateString('es', {
    weekday: 'long', day: 'numeric', month: 'long',
    ...(ymd.slice(0, 4) !== today.slice(0, 4) && { year: 'numeric' }),
  }).replace(',', '');
  return long[0].toUpperCase() + long.slice(1);
}

export function shortDay(ymd, today) {
  const label = dayLabel(ymd, today);
  if (label.startsWith('Hoy')) return 'Hoy';
  if (label.startsWith('Ayer')) return 'Ayer';
  return new Date(`${ymd}T12:00:00`).toLocaleDateString('es', { day: 'numeric', month: 'short' });
}
