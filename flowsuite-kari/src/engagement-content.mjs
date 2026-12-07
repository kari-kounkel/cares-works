export const brandV1 = {
  name: 'CARES Consulting Inc',
  logo: '/assets/cares-documents-v1/cares-neon-original.png',
};

const section = (heading, text = '') => ({ heading, text });
const payment = () => ({ total: '', deposit: '', recurring: '', schedule: '', methods: '', instructions: '', link: '' });

export function newEngagement(type) {
  const agreement = type === 'Service Agreement';
  return {
    type, template: 'cares-v1', title: '', clientId: '', opportunityId: '',
    client: '', email: '', clientLogo: '', effective: '', intro: '',
    sections: agreement
      ? [
        section('Scope of services', '[APPROVED SCOPE]'),
        section('Deliverables and timeline', '[APPROVED DELIVERABLES AND TIMELINE]'),
        section('Responsibilities and agreement provisions', '[APPROVED RESPONSIBILITIES AND PROVISIONS]'),
      ]
      : [section('Scope and deliverables'), section('Timeline'), section('Next steps')],
    payment: payment(),
    signatureRequired: agreement,
  };
}

export const marcoDocument = {...newEngagement('Proposal'),title:'Client proposal',sections:[section('Scope','[Private client content excluded from integration source]')]};

export const marcoId = 'bd73705a-1376-4666-a53b-52f60fb09ee1';
export const stripeLink = value => /^https:\/\/(buy|invoice|checkout)\.stripe\.com\/[A-Za-z0-9/_-]+$/.test(value || '') ? value : '';

export function clientBrand(value) {
  if (/^\/assets\/cares-documents-v1\/[A-Za-z0-9_-]+\.png$/.test(value || '')) return value;
  if (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value || '') && value.length < 35000) return value;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch { /* An empty or incomplete image URL can be edited in the form. */ }
  return '';
}
