// Older versions of the site used hash addresses (#/p/ghum?qr, #/scan, …), and those are printed on
// the QR codes at the stations. This tiny script runs before the page renders and moves such an
// address to its current form, so every printed code keeps working.
export const LEGACY_REDIRECT_SCRIPT = `(function () {
  var hash = location.hash;
  if (hash.indexOf("#/") !== 0) return;
  var parts = hash.slice(2).split("?");
  var path = parts[0].split("/");
  var query = parts[1] || "";
  var section = path[0];
  var target = "/";
  if (section === "p" && path[1]) {
    var id = decodeURIComponent(path[1]);
    target = id.indexOf("c-") === 0 ? "/place/?id=" + encodeURIComponent(id) : "/p/" + encodeURIComponent(id) + "/";
    if (query) target += (target.indexOf("?") < 0 ? "?" : "&") + query;
  } else if (["scan", "stories", "journey", "add", "admin", "qr"].indexOf(section) >= 0) {
    target = "/" + section + "/" + (query ? "?" + query : "");
  }
  location.replace(target);
})();`;
