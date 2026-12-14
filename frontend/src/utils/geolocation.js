/** Resolve the device position as { lat, lng }, or reject with a message the UI can show. */
export function getCurrentPosition({ timeout = 10000 } = {}) {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("This browser can't share your location. Type an address instead."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) =>
        reject(
          new Error(
            err.code === 1
              ? 'Location access is blocked. Allow it in your browser settings or type an address.'
              : "We couldn't find your location. Type an address instead."
          )
        ),
      { enableHighAccuracy: true, timeout, maximumAge: 30000 }
    );
  });
}
