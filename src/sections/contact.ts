import { $, $$ } from '../lib/dom';
import { formConfig, formMailLabels as L } from '../config';
import { normalizeTrPhone, normalizeIntlPhone, formatTrPhone, toE164 } from '../lib/phone';

type Messages = Record<'required' | 'name' | 'phone' | 'email' | 'date' | 'guests' | 'kvkk' | 'summary' | 'network', string>;

export interface ContactPayload {
  name: string;
  phone: string;
  email?: string;
  date?: string;
  guests?: number;
  tour?: string;
  route?: string;
  message?: string;
  kvkk: true;
  source: string;
  submittedAt: string;
}

/** Web3Forms gövdesi: alan adları okunaklı, seçimler (tur/rota) kimlik değil görünen adlarıyla. */
function web3formsBody(p: ContactPayload, form: HTMLFormElement) {
  const text = (name: string) => {
    const s = form.elements.namedItem(name) as HTMLSelectElement | null;
    return s && s.value ? s.selectedOptions[0]?.textContent?.trim() : undefined;
  };
  const brand = form.dataset.brand || document.title;
  const fields: Record<string, string | number | undefined> = {
    [L.name]: p.name,
    [L.phone]: p.phone,
    [L.email]: p.email,
    [L.date]: p.date,
    [L.guests]: p.guests,
    [L.tour]: text('tour'),
    [L.route]: text('route'),
    [L.message]: p.message,
    [L.lang]: document.documentElement.lang,
    [L.source]: p.source,
  };
  const clean = Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined && v !== ''));
  return {
    access_key: formConfig.accessKey,
    subject: `${brand}: ${L.subject} (${p.name})`,
    from_name: brand,
    // Ziyaretçi e-posta verdiyse "Yanıtla" ona gider
    ...(p.email ? { replyto: p.email } : {}),
    botcheck: (form.elements.namedItem('botcheck') as HTMLInputElement | null)?.checked ?? false,
    ...clean,
  };
}

/** Gönderim adaptörü — formConfig ile tek noktadan değiştirilir. */
async function send(payload: ContactPayload, form: HTMLFormElement) {
  if (formConfig.provider === 'web3forms' && formConfig.endpoint) {
    const res = await fetch(formConfig.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(web3formsBody(payload, form)),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.message || `HTTP ${res.status}`);
    return;
  }
  if (!formConfig.endpoint) {
    console.log('[İletişim formu] Gönderim adresi tanımlı değil; veri:', payload);
    await new Promise((r) => setTimeout(r, 500));
    return;
  }
  const body =
    formConfig.mode === 'json'
      ? JSON.stringify(payload)
      : (() => {
          const fd = new FormData();
          Object.entries(payload).forEach(([k, v]) => v !== undefined && fd.append(k, String(v)));
          return fd;
        })();
  const res = await fetch(formConfig.endpoint, {
    method: 'POST',
    headers: { Accept: 'application/json', ...(formConfig.mode === 'json' ? { 'Content-Type': 'application/json' } : {}), ...formConfig.headers },
    body,
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

export function initContact() {
  const form = $<HTMLFormElement>('[data-contact-form]');
  if (!form) return;
  const msgs: Messages = JSON.parse($('#form-messages')?.textContent || '{}');
  const summary = $('[data-form-summary]', form)!;
  const success = $('[data-form-success]')!;
  const submit = $<HTMLButtonElement>('[data-submit]', form)!;
  const el = <T extends HTMLElement = HTMLInputElement>(name: string) => form.elements.namedItem(name) as unknown as T;

  // Telefon: 'tr' yalnızca Türkiye numarası, 'intl' ülke kodlu (İngilizce site)
  const intl = form.dataset.phoneMode === 'intl';
  const toPhone = (v: string) => (intl ? normalizeIntlPhone(v) : (() => { const n = normalizeTrPhone(v); return n ? toE164(n) : null; })());
  const name = el('name'), phone = el('phone'), email = el('email'), date = el('date'), guests = el('guests'), kvkk = el('kvkk');
  const tour = el<HTMLSelectElement>('tour'), route = el<HTMLSelectElement>('route'), message = el<HTMLTextAreaElement>('message');

  // Tarih: bugünden önce seçilemez
  const today = new Date();
  const iso = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  date.min = iso(today);

  const rules: [HTMLInputElement, () => string | null][] = [
    [name, () => (name.value.trim().length >= 2 ? null : name.value.trim() ? msgs.name : msgs.required)],
    [phone, () => (!phone.value.trim() ? msgs.required : toPhone(phone.value) ? null : msgs.phone)],
    [email, () => (!email.value.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim()) ? null : msgs.email)],
    [date, () => (!date.value || date.value >= date.min ? null : msgs.date)],
    [guests, () => {
      if (!guests.value) return null;
      const n = Number(guests.value);
      return Number.isInteger(n) && n >= 1 && n <= 50 ? null : msgs.guests;
    }],
    [kvkk, () => (kvkk.checked ? null : msgs.kvkk)],
  ];

  const setError = (input: HTMLInputElement, error: string | null) => {
    const out = $(`[data-error-for="${input.id}"]`, form);
    input.setAttribute('aria-invalid', String(!!error));
    if (!error) input.removeAttribute('aria-invalid');
    if (out) {
      out.textContent = error ?? '';
      out.hidden = !error;
    }
  };
  const validateOne = (input: HTMLInputElement) => {
    const rule = rules.find(([i]) => i === input);
    const err = rule ? rule[1]() : null;
    setError(input, err);
    return !err;
  };

  let attempted = false;
  // Odak bir tıklamayla kaybolduysa hata mesajı tıklama bitene kadar ertelenir:
  // mesaj alanları aşağı ittiğinde basılan öğe (ör. onay kutusu) yerinden kayar ve tıklama boşa düşerdi.
  let pointerDown = false;
  document.addEventListener('pointerdown', () => (pointerDown = true), true);
  document.addEventListener('pointerup', () => (pointerDown = false), true);
  const afterPointer = (fn: () => void) => {
    if (!pointerDown) return fn();
    document.addEventListener('pointerup', () => setTimeout(fn, 0), { once: true, capture: true });
  };
  rules.forEach(([input]) => {
    const evt = input.type === 'checkbox' ? 'change' : 'input';
    input.addEventListener(evt, () => attempted && validateOne(input));
    input.addEventListener('blur', () => {
      if (input.value) afterPointer(() => validateOne(input));
    });
  });
  // Telefonu okunaklı biçime getir
  phone.addEventListener('blur', () => {
    if (intl) return;
    const n = normalizeTrPhone(phone.value);
    if (n) phone.value = formatTrPhone(n);
  });

  // Tur kartlarındaki "Bu günü planlayalım" ilgili turu seçer
  $$<HTMLAnchorElement>('[data-tour]').forEach((a) =>
    a.addEventListener('click', () => {
      tour.value = a.dataset.tour ?? '';
    }),
  );

  // Rota kartından gelindiyse (/?rota=bodrum-gokova#iletisim) rota seçili gelir
  const rota = new URLSearchParams(location.search).get('rota');
  if (rota && route && [...route.options].some((o) => o.value === rota)) route.value = rota;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    attempted = true;
    const invalid = rules.filter(([input]) => !validateOne(input)).map(([i]) => i);
    if (invalid.length) {
      summary.textContent = msgs.summary;
      summary.hidden = false;
      invalid[0].focus();
      return;
    }
    summary.hidden = true;

    const payload: ContactPayload = {
      name: name.value.trim(),
      phone: toPhone(phone.value)!,
      email: email.value.trim() || undefined,
      date: date.value || undefined,
      guests: guests.value ? Number(guests.value) : undefined,
      tour: tour.value || undefined,
      route: route?.value || undefined,
      message: message.value.trim() || undefined,
      kvkk: true,
      source: location.href,
      submittedAt: new Date().toISOString(),
    };

    const label = $('span', submit)!;
    const original = label.textContent;
    submit.disabled = true;
    submit.setAttribute('aria-busy', 'true');
    label.textContent = submit.dataset.labelSending ?? original;
    try {
      await send(payload, form);
      form.hidden = true;
      success.hidden = false;
      success.focus();
    } catch (err) {
      console.warn('Form gönderilemedi', err);
      summary.textContent = msgs.network;
      summary.hidden = false;
    } finally {
      submit.disabled = false;
      submit.removeAttribute('aria-busy');
      label.textContent = original;
    }
  });

  $('[data-form-reset]', success)?.addEventListener('click', () => {
    form.reset();
    attempted = false;
    rules.forEach(([i]) => setError(i, null));
    success.hidden = true;
    form.hidden = false;
    name.focus();
  });
}
