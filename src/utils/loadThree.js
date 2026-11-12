mkdir -p src/utils && cat << 'EOF' > src/utils/loadThree.js
let loadPromise = null;

export const loadThreeJS = () => {
  if (window.THREE?.OrbitControls) {
    return Promise.resolve(window.THREE);
  }
  if (loadPromise) return loadPromise;

  loadPromise = new Promise((resolve, reject) => {
    const loadScript = (src) =>
      new Promise((res, rej) => {
        if (document.querySelector(`script[src="${src}"]`)) return res();
        const s = document.createElement('script');
        s.src = src;
        s.async = true;
        s.onload = res;
        s.onerror = rej;
        document.head.appendChild(s);
      });

    loadScript('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js')
      .then(() => loadScript('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js'))
      .then(() => resolve(window.THREE))
      .catch((err) => {
        loadPromise = null;
        reject(err);
      });
  });

  return loadPromise;
};
EOF
