// The exercise owns the simulator and renders this view after each navigation.
window.addEventListener('pageshow', () => {
  if (window.opener && !window.opener.closed) {
    window.opener.postMessage('labos-view-ready', location.origin);
  }
});
