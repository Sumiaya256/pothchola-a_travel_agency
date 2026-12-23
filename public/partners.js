// Partnership application form
const form = document.getElementById("applyPartnerForm");
if (form) {
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const value = (id) => document.getElementById(id).value;
    const msg = document.getElementById("applyMsg");
    try {
      await api("/partners/apply", "POST", {
        company: value("a_org"),
        contact: value("a_contact"),
        email: value("a_email"),
        phone: value("a_phone"),
        location: value("a_location"),
        service: [value("a_type"), value("a_services")].filter(Boolean).join(": "),
        notes: value("a_desc"),
      });
      msg.textContent = "✅ Application submitted!";
      form.reset();
    } catch (err) {
      msg.textContent = err.message;
    }
  });
}
