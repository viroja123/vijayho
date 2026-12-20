(function (window) {
   "use strict";

   const STORAGE_KEY = "vijayho_inquiries_v1";

   const CONFIG = {
      WHATSAPP_NUMBER: "917990506528",
      PHONE_DISPLAY: "+91 79905 06528",
      EMAIL: "info.vijayho@gmail.com",
      MAIL_ENDPOINT: "../../assets/mail.php",
      // Optional: paste a Supabase Edge Function / Google Apps Script / n8n webhook URL here for cloud sync
      WEBHOOK_URL: "",
      CRM_PIN: "2026"
   };

   const STATUSES = [
      "New",
      "In Review",
      "Audit Scheduled",
      "Proposal Sent",
      "Won",
      "Closed"
   ];

   function readStore() {
      try {
         const raw = window.localStorage.getItem(STORAGE_KEY);
         const parsed = raw ? JSON.parse(raw) : [];
         return Array.isArray(parsed) ? parsed : [];
      } catch (err) {
         return [];
      }
   }

   function writeStore(items) {
      try {
         window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
         return true;
      } catch (err) {
         return false;
      }
   }

   function generateLeadId() {
      const year = new Date().getFullYear();
      const rand = Math.floor(1000 + Math.random() * 9000);
      return `VJ-${year}-${rand}`;
   }

   function normalizeDigits(phone) {
      return String(phone || "").replace(/\D/g, "");
   }

   function create(payload) {
      const now = new Date().toISOString();
      const items = readStore();
      let id = generateLeadId();
      while (items.some((item) => item.id === id)) {
         id = generateLeadId();
      }

      const lead = {
         id,
         name: String(payload.name || "").trim(),
         company: String(payload.company || "").trim(),
         phone: String(payload.phone || "").trim(),
         email: String(payload.email || "").trim(),
         service: String(payload.service || "").trim(),
         message: String(payload.message || "").trim(),
         status: STATUSES.includes(payload.status) ? payload.status : "New",
         notes: String(payload.notes || "").trim(),
         source: String(payload.source || "Contact V1"),
         createdAt: now,
         updatedAt: now
      };

      items.unshift(lead);
      writeStore(items);
      return lead;
   }

   function list() {
      return readStore().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
   }

   function findByQuery(query) {
      const trimmed = String(query || "").trim();
      if (!trimmed) return [];
      const upper = trimmed.toUpperCase();
      const digits = normalizeDigits(trimmed);

      return list().filter((item) => {
         if (item.id.toUpperCase() === upper) return true;
         if (digits.length >= 6) {
            const itemDigits = normalizeDigits(item.phone);
            if (itemDigits && (itemDigits.endsWith(digits) || digits.endsWith(itemDigits))) {
               return true;
            }
         }
         return false;
      });
   }

   function updateStatus(id, status) {
      if (!STATUSES.includes(status)) return null;
      const items = readStore();
      const idx = items.findIndex((item) => item.id === id);
      if (idx === -1) return null;
      items[idx].status = status;
      items[idx].updatedAt = new Date().toISOString();
      writeStore(items);
      return items[idx];
   }

   function updateNote(id, notes) {
      const items = readStore();
      const idx = items.findIndex((item) => item.id === id);
      if (idx === -1) return null;
      items[idx].notes = String(notes || "").trim();
      items[idx].updatedAt = new Date().toISOString();
      writeStore(items);
      return items[idx];
   }

   function remove(id) {
      const items = readStore();
      const filtered = items.filter((item) => item.id !== id);
      writeStore(filtered);
      return filtered.length !== items.length;
   }

   function buildWhatsAppUrl(lead) {
      const lines = [
         `Hi Vijayho Growth Desk, I submitted an inquiry (${lead.id}):`,
         `• Name: ${lead.name}`,
         lead.company ? `• Company: ${lead.company}` : "",
         `• Phone: ${lead.phone}`,
         lead.email ? `• Email: ${lead.email}` : "",
         lead.service ? `• Service: ${lead.service}` : "",
         lead.message ? `• Brief: ${lead.message}` : ""
      ].filter(Boolean);

      return `https://wa.me/${CONFIG.WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
   }

   async function dispatchRemote(lead) {
      const result = { mailSent: false, webhookSent: false };

      if (window.location.protocol.startsWith("http")) {
         try {
            const res = await fetch(CONFIG.MAIL_ENDPOINT, {
               method: "POST",
               headers: { "Content-Type": "application/json", Accept: "application/json" },
               body: JSON.stringify({
                  leadId: lead.id,
                  name: lead.name,
                  company: lead.company,
                  phone: lead.phone,
                  email: lead.email,
                  service: lead.service,
                  message: lead.message
               })
            });
            if (res.ok) {
               const data = await res.json().catch(() => ({}));
               result.mailSent = Boolean(data && data.ok);
            }
         } catch (err) {
            result.mailSent = false;
         }
      }

      if (CONFIG.WEBHOOK_URL) {
         try {
            const res = await fetch(CONFIG.WEBHOOK_URL, {
               method: "POST",
               headers: { "Content-Type": "application/json" },
               body: JSON.stringify(lead)
            });
            result.webhookSent = res.ok;
         } catch (err) {
            result.webhookSent = false;
         }
      }

      return result;
   }

   function exportCsv() {
      const items = list();
      const headers = [
         "Lead ID",
         "Status",
         "Name",
         "Company",
         "Phone/WhatsApp",
         "Email",
         "Service",
         "Message",
         "Notes",
         "Created At",
         "Updated At"
      ];
      const escapeCell = (val) => `"${String(val || "").replace(/"/g, '""')}"`;
      const rows = items.map((item) =>
         [
            item.id,
            item.status,
            item.name,
            item.company,
            item.phone,
            item.email,
            item.service,
            item.message,
            item.notes,
            item.createdAt,
            item.updatedAt
         ]
            .map(escapeCell)
            .join(",")
      );
      return [headers.map(escapeCell).join(","), ...rows].join("\r\n");
   }

   window.VijayhoLeads = {
      CONFIG,
      STATUSES,
      create,
      list,
      findByQuery,
      updateStatus,
      updateNote,
      remove,
      buildWhatsAppUrl,
      dispatchRemote,
      exportCsv
   };
})(window);
