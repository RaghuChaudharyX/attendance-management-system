// On the web the device ID is stored in the browser (localStorage). In an Android APK (Capacitor)
// use getId() from @capacitor/device here.
export function getDeviceId() {
  let id = localStorage.getItem('deviceId');
  if (!id) { id = crypto.randomUUID(); localStorage.setItem('deviceId', id); }
  return id;
}
