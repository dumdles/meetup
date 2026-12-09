import "server-only";
// Sends an email with Resend (https://resend.com) when RESEND_API_KEY is set.
// In development without a key, the email is printed to the terminal instead,
// so password resets can be tested on a local server.

export async function sendEmail(msg: { to: string; subject: string; text: string; html: string }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    if (process.env.NODE_ENV !== "production") {
      console.log(`\n--- Email to ${msg.to}: ${msg.subject} ---\n${msg.text}\n---\n`);
      return;
    }
    throw new Error("Email is not set up (RESEND_API_KEY is missing).");
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM || "Meetup <onboarding@resend.dev>",
      to: [msg.to],
      subject: msg.subject,
      text: msg.text,
      html: msg.html,
    }),
  });
  if (!res.ok) throw new Error(`Resend refused the email (${res.status}): ${await res.text()}`);
}
