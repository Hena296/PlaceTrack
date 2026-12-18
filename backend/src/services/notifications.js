import nodemailer from 'nodemailer';
let transporter;
function getTransporter() {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) return null;
  if (!transporter) transporter = nodemailer.createTransport({ host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587), secure: process.env.SMTP_SECURE === 'true', auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } });
  return transporter;
}
export async function sendStatusEmail({ student, job, status, note }) {
  const transport = getTransporter();
  const subject = `Update on your ${job.title} application at ${job.company}`;
  const messages = {
    SHORTLISTED: `Congratulations ${student.name}, your application has been shortlisted for ${job.title} at ${job.company}. The recruiter will share the next steps.`,
    REJECTED: `Hello ${student.name}, thank you for applying for ${job.title} at ${job.company}. We are unable to move forward with your application at this time. We appreciate your interest and encourage you to apply for future opportunities.`,
    SELECTED: `Congratulations ${student.name}, you have been selected for ${job.title} at ${job.company}. Please review the next-round details below and contact the recruiter if you need clarification.`,
    APPLIED: `Hello ${student.name}, your application for ${job.title} at ${job.company} has been received.`
  };
  const body = `${messages[status] || messages.APPLIED}\n\n${note ? `Recruiter message: ${note}\n\n` : ''}PlaceTrack`;
  if (!transport) { console.info(`[EMAIL NOT SENT - SMTP NOT CONFIGURED] To: ${student.email} | Subject: ${subject}\n${body}`); return { sent: false, reason: 'SMTP not configured; notification logged by backend' }; }
  await transport.sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to: student.email, subject, text: body });
  return { sent: true };
}


export async function sendTestEmail(to) {
  const transport = getTransporter();
  if (!transport) return { sent: false, reason: 'SMTP is not configured. Add SMTP_HOST, SMTP_USER, and SMTP_PASS to backend/.env.' };
  await transport.sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to,
    subject: 'PlaceTrack email configuration test',
    text: 'Your PlaceTrack email configuration is working. Application status notifications can now be delivered.\n\nPlaceTrack'
  });
  return { sent: true, reason: `Test email accepted for delivery to ${to}` };
}
