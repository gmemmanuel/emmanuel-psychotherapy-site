// The page script, added to the end of every counted page as an inline <script>.
// It sets no cookie and writes nothing to the browser (no localStorage, no sessionStorage).
// It sends three kinds of small events to this site's own Worker, nowhere else:
//   pv       a page view, with the referring site's hostname and any utm_source, utm_medium
//            and utm_campaign tags
//   click    a click on a link or button, labelled by where it sits and what it says
//   section  a section of the page scrolled at least halfway into view, once per page view
// Browsers that send Global Privacy Control or Do Not Track are not counted at all, nor are
// pages rendered for someone signed in to the editor (marked data-vc-off on <html>) or
// automated and headless browsers. The server checks again, from the existing login.

export function clientScript(endpoint) {
	return `(function(){try{
var n=navigator,w=window,ua=n.userAgent||"";
if(n.globalPrivacyControl||n.doNotTrack==="1"||n.webdriver||document.documentElement.hasAttribute("data-vc-off"))return;
if(/headless|phantomjs/i.test(ua)||(n.userAgentData&&(n.userAgentData.brands||[]).some(function(b){return/headless/i.test(b.brand)}))||(w.outerWidth===0&&w.outerHeight===0)||w.callPhantom||w._phantom||w.__nightmare||w.Cypress||w.__playwright__binding__||w.__pwInitScripts||w.domAutomation||w.domAutomationController)return;
var E=${JSON.stringify(endpoint)};
function send(o){o.p=location.pathname;var b=JSON.stringify(o);
if(n.sendBeacon&&n.sendBeacon(E,b))return;
try{fetch(E,{method:"POST",body:b,keepalive:true,credentials:"same-origin"})}catch(e){}}
function txt(el){return((el.getAttribute("aria-label")||el.textContent||"")+"").replace(/\\s+/g," ").trim().slice(0,50)}
function area(el){var t=el.closest("[data-track-area]");if(t)return t.getAttribute("data-track-area");
var s=el.closest("section[id],[id].section,article[id]");if(s)return"#"+s.id;
var l=el.closest("header,nav,footer,main,aside");return l?l.tagName.toLowerCase():"page"}
var r="";try{if(document.referrer){var u=new URL(document.referrer);if(u.host!==location.host)r=u.hostname}}catch(e){}
var q=new URLSearchParams(location.search);
send({t:"pv",r:r,s:q.get("utm_source")||q.get("ref")||"",m:q.get("utm_medium")||"",c:q.get("utm_campaign")||""});
document.addEventListener("click",function(e){var el=e.target&&e.target.closest&&e.target.closest("[data-track],a[href],button");if(!el)return;
var lab=el.getAttribute("data-track");
if(!lab){var d="",h=el.getAttribute("href")||"";
if(/^mailto:/i.test(h))d=" (email)";else if(/^tel:/i.test(h))d=" (phone)";
else if(h){try{var x=new URL(h,location.href);d=x.host!==location.host?" (to "+x.hostname+")":(x.pathname!==location.pathname?" ("+x.pathname+")":"")}catch(e){}}
lab=area(el)+": "+(txt(el)||el.tagName.toLowerCase())+d}
send({t:"click",l:lab})},true);
if("IntersectionObserver"in window){var seen={};var io=new IntersectionObserver(function(es){es.forEach(function(en){
if(!en.isIntersecting||(en.intersectionRatio<0.5&&en.intersectionRect.height<innerHeight*0.5))return;var el=en.target;var k=el.getAttribute("data-track-view")||("#"+el.id);
io.unobserve(el);if(seen[k])return;seen[k]=1;send({t:"section",l:k})})},{threshold:[0.1,0.25,0.5]});
document.querySelectorAll("section[id],[data-track-view]").forEach(function(el){io.observe(el)})}
}catch(e){}})();`;
}
