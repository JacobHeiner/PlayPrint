export const root = document.querySelector('#app');
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export function safeLink(v) {
    try {
        let u = new URL(v);
        return ['https:', 'http:'].includes(u.protocol) ? u.href : null;
    }
    catch {
        return null;
    }
}
export function cleanRich(html) {
    let t = document.createElement('template');
    t.innerHTML = html || '';
    let allowed = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'UL', 'OL', 'LI', 'P', 'DIV', 'BR', 'A']);
    function walk(n) {
        for (let c of [...n.childNodes]) {
            if (c.nodeType === 3)
                continue;
            if (!(c instanceof Element)) {
                c.remove();
                continue;
            }
            if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT'].includes(c.tagName)) {
                c.remove();
                continue;
            }
            walk(c);
            if (!allowed.has(c.tagName)) {
                c.replaceWith(...c.childNodes);
                continue;
            }
            let href = c.tagName === 'A' ? safeLink(c.getAttribute('href')) : null;
            for (let a of [...c.attributes])
                c.removeAttribute(a.name);
            if (href) {
                c.setAttribute('href', href);
                c.setAttribute('target', '_blank');
                c.setAttribute('rel', 'noopener noreferrer');
            }
        }
    }
    walk(t.content);
    return t.innerHTML;
}
export function pp64ago(t) {
    let m = Math.max(0, Math.floor((Date.now() - t) / 60000));
    return m < 1
        ? 'Just now'
        : m < 60
            ? m + ' minute' + (m === 1 ? '' : 's') + ' ago'
            : m < 1440
                ? Math.floor(m / 60) + ' hours ago'
                : m < 2880
                    ? 'Yesterday'
                    : m < 10080
                        ? Math.floor(m / 1440) + ' days ago'
                        : pp644date(t);
}
export function pp644date(t) {
    return new Date(t).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}
export function pp644time(t) {
    return new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
}
function v61toast(text) {
    let n = document.createElement('div');
    n.className = 'v61toast';
    n.textContent = text;
    document.body.append(n);
    setTimeout(() => n.remove(), 2200);
}
export function v61dialog(html) {
    let d = document.createElement('dialog');
    d.className = 'v61dialog';
    d.innerHTML = html;
    document.body.append(d);
    d.addEventListener('close', () => d.remove());
    d.showModal();
    return d;
}
