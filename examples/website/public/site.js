/* global DPDP, document */
DPDP.on("change", function () {
  document.getElementById("marketing").textContent = DPDP.hasConsent("marketing") ? "yes" : "no";
});
