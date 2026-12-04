import { esc, v61dialog } from './dom.js';
function largerCover(url) {
    return url.replace(/\/t_[^/]+\//, '/t_cover_big_2x/');
}
export function openGameBoxViewer(name, coverUrl, backArtworkUrl) {
    const source = largerCover(coverUrl);
    const frontSource = source || coverUrl;
    const dialog = v61dialog('<div class="pp10viewer" aria-label="Interactive game case viewer">' +
        '<div class="pp10stage" aria-label="Hold and drag to rotate the case">' +
        '<div class="pp10case">' +
        '<div class="pp10face pp10front"><img alt="' + esc(name) + ' cover"' + (frontSource ? ' src="' + esc(frontSource) + '"' : ' hidden') + ' data-fallback="' + esc(coverUrl) + '"><span class="pp10gloss" aria-hidden="true"></span></div>' +
        '<div class="pp10face pp10back"><img class="pp10backArtwork" alt="' + esc(name) + ' back cover"' + (backArtworkUrl ? ' src="' + esc(backArtworkUrl) + '"' : ' hidden') + '><div class="pp10backBrand" role="img" aria-label="PlayPrint branded back cover"><span class="pp10backSymbol" aria-hidden="true"></span><span class="pp10officialWordmark pp10backWordmark" aria-hidden="true"><img src="./assets/playprint-word-play.png" alt=""><span class="pp10wordPrint"></span></span><span class="pp10backMessage">Back cover artwork coming in a future update.</span></div><span class="pp10gloss" aria-hidden="true"></span></div>' +
        '<div class="pp10side pp10spine" aria-hidden="true"><span class="pp10officialWordmark pp10spineWordmark"><img src="./assets/playprint-word-play.png" alt=""><span class="pp10wordPrint"></span></span><span class="pp10spineSymbol"></span></div><div class="pp10side pp10right" aria-hidden="true"></div>' +
        '<div class="pp10side pp10top" aria-hidden="true"></div><div class="pp10side pp10bottom" aria-hidden="true"></div>' +
        '</div>' +
        '</div>' +
        '<p class="pp10instruction">Hold and drag to rotate the case</p>' +
        '<div class="pp10controls"><button type="button" data-pp10front>Front</button><button type="button" data-pp10back>Back</button><button type="button" data-pp10exit>Exit</button></div>' +
        '</div>');
    dialog.classList.add('pp10dialog');
    dialog.setAttribute('aria-label', name + ' game case');
    const stage = dialog.querySelector('.pp10stage');
    const box = dialog.querySelector('.pp10case');
    const image = dialog.querySelector('.pp10front img');
    const backImage = dialog.querySelector('.pp10backArtwork');
    const backBrand = dialog.querySelector('.pp10backBrand');
    image.addEventListener('error', () => {
        if (image.dataset.fallback && image.src !== image.dataset.fallback)
            image.src = image.dataset.fallback;
        else
            image.hidden = true;
    }, { once: true });
    backImage.addEventListener('load', () => {
        backImage.hidden = false;
        backBrand.hidden = true;
    }, { once: true });
    backImage.addEventListener('error', () => {
        backImage.hidden = true;
        backBrand.hidden = false;
    }, { once: true });
    let yaw = 0;
    let pitch = 0;
    let gesture = null;
    let settleTimer = 0;
    const paint = () => {
        box.style.transform = `rotateX(${pitch}deg) rotateY(${yaw}deg)`;
        box.style.setProperty('--pp10light-x', `${50 + Math.sin(yaw * Math.PI / 180) * 18}%`);
        box.style.setProperty('--pp10light-y', `${42 + Math.sin(pitch * Math.PI / 180) * 12}%`);
    };
    stage.addEventListener('pointerdown', event => {
        if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0))
            return;
        event.preventDefault();
        gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw, pitch };
        stage.setPointerCapture(event.pointerId);
        box.classList.add('pp10dragging');
    });
    stage.addEventListener('pointermove', event => {
        if (!gesture || event.pointerId !== gesture.id)
            return;
        yaw = gesture.yaw + (event.clientX - gesture.x) * 0.62;
        pitch = Math.max(-38, Math.min(38, gesture.pitch - (event.clientY - gesture.y) * 0.52));
        paint();
    });
    const endGesture = (event) => {
        if (!gesture || event.pointerId !== gesture.id)
            return;
        gesture = null;
        box.classList.remove('pp10dragging');
    };
    stage.addEventListener('pointerup', endGesture);
    stage.addEventListener('pointercancel', endGesture);
    stage.addEventListener('lostpointercapture', endGesture);
    const faceButton = dialog.querySelector('[data-pp10front]');
    const backButton = dialog.querySelector('[data-pp10back]');
    faceButton.addEventListener('click', () => {
        window.clearTimeout(settleTimer);
        box.classList.remove('pp10dragging');
        box.classList.add('pp10settling');
        yaw = 0;
        pitch = 0;
        paint();
        settleTimer = window.setTimeout(() => box.classList.remove('pp10settling'), 500);
    });
    backButton.addEventListener('click', () => {
        window.clearTimeout(settleTimer);
        box.classList.remove('pp10dragging');
        box.classList.add('pp10settling');
        yaw = Math.round((yaw - 180) / 360) * 360 + 180;
        pitch = 0;
        paint();
        settleTimer = window.setTimeout(() => box.classList.remove('pp10settling'), 500);
    });
    dialog.querySelector('[data-pp10exit]').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => window.clearTimeout(settleTimer), { once: true });
}
