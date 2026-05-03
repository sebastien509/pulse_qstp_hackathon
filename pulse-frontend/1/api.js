import axios from 'axios';
import { mockAIResult, startups, portfolio, demoStartup, resources } from './mock';

const API_URL = import.meta.env.VITE_API_URL || '';
const MOCK_DELAY = 550;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function safeCall(path, payload, fallback, method = 'post') {
  if (!API_URL) { await sleep(MOCK_DELAY); return fallback; }
  try {
    const res = method === 'get' ? await axios.get(`${API_URL}${path}`) : await axios.post(`${API_URL}${path}`, payload);
    return res.data;
  } catch (err) {
    console.warn(`API fallback for ${path}`, err?.message);
    await sleep(MOCK_DELAY);
    return fallback;
  }
}
export const submitPulseSession = (payload) => safeCall('/pulse/session', payload, mockAIResult);
export const getFounderDashboard = (startupId = 1) => safeCall(`/founder/${startupId}/dashboard`, null, { startup: demoStartup, pulse: mockAIResult }, 'get');
export const getQstpDashboard = () => safeCall('/qstp/dashboard', null, { portfolio, startups, insights: mockAIResult.insights, actions: mockAIResult.qstp_actions }, 'get');
export const getStartupDetail = (startupId = 1) => safeCall(`/qstp/startups/${startupId}`, null, { startup: startups.find(s => s.id === startupId) || startups[0], pulse: mockAIResult, resources }, 'get');
export const generateEmailDraft = (context) => safeCall('/actions/email-draft', context, {
  send_to: context?.to || 'bd-support@qstp.qa',
  subject: `Request for ${context?.title || 'QSTP Support'} — AquaSense AI`,
  body: `Hi QSTP Team,\n\nFollowing this week’s Pulse update, AquaSense AI is requesting support with ${context?.title || 'a strategic next step'}. The company closed a $5k pilot, hired one intern, and needs introductions to municipal water stakeholders.\n\nRecommended next step: schedule a short BD support call and review the partnership brief.\n\nBest,\nPulse`,
  attachments_needed: ['One-page partnership brief', 'Latest KPI snapshot', 'Impact summary'],
  reason: 'Generated from founder Pulse session and QSTP support routing.'
});
export const generateReport = (context) => safeCall('/actions/report', context, {
  title: 'AquaSense AI — Weekly KPI & Impact Snapshot',
  summary: 'High momentum week with paid pilot, hiring progress, and strong water/climate impact alignment.',
  bullets: ['Revenue +$5k', 'POC signed +1', 'Headcount +1', '20,000 liters monitored', 'High QNV2030 alignment'],
});
export const generateBooking = (context) => safeCall('/actions/booking', context, {
  meeting_type: 'BD Support Call', department: 'Business Development', duration: '25 min', agenda: ['Pilot overview', 'Municipal stakeholder intro map', 'Partnership brief review'], recommended_attendees: ['Founder', 'QSTP BD Lead', 'Incubation Manager']
});
export const sendResource = (context) => safeCall('/actions/resource', context, { ok: true, message: 'Resource prepared and marked as sent in demo mode.' });
