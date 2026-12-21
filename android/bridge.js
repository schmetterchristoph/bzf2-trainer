// Verbindet die Lernapp mit der Sprachausgabe von Android. Wird nur in die APK eingebaut.
window.ANDROID=true;
window.claude={use:async n=>n==="tts"?{speak:async t=>{Sprecher.sprich(t)},stop:()=>Sprecher.still()}:null};
