"use strict";
exports.id = 482;
exports.ids = [482];
exports.modules = {

/***/ 3279:
/***/ ((__unused_webpack_module, __webpack_exports__, __webpack_require__) => {

/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   C: () => (/* binding */ functions)
/* harmony export */ });
/* unused harmony export db */
/* harmony import */ var firebase_app__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(4529);
/* harmony import */ var firebase_firestore__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(2749);
/* harmony import */ var firebase_functions__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(6946);
const firebaseConfig={authDomain:"://firebaseapp.com",projectId:"web3-social-connect",storageBucket:"://appspot.com"};const app=(0,firebase_app__WEBPACK_IMPORTED_MODULE_0__/* .initializeApp */ .Wp)(firebaseConfig);const db=(0,firebase_firestore__WEBPACK_IMPORTED_MODULE_1__/* .getFirestore */ .aU)(app);const functions=(0,firebase_functions__WEBPACK_IMPORTED_MODULE_2__/* .getFunctions */ .Uz)(app);if(typeof window!=="undefined"){(0,firebase_functions__WEBPACK_IMPORTED_MODULE_2__/* .connectFunctionsEmulator */ .f5)(functions,"localhost",5001);console.log("📡 Connected via Localhost Proxy Matrix");}

/***/ }),

/***/ 4618:
/***/ ((__unused_webpack_module, __webpack_exports__, __webpack_require__) => {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (__WEBPACK_DEFAULT_EXPORT__)
/* harmony export */ });
/* harmony import */ var react__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(7658);
/* harmony import */ var react__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(react__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var firebase_functions__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(6946);
/* harmony import */ var _firebase__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(3279);
const Gaming=()=>{var _nftData$attributes;const{0:wallet,1:setWallet}=(0,react__WEBPACK_IMPORTED_MODULE_0__.useState)("");const{0:loading,1:setLoading}=(0,react__WEBPACK_IMPORTED_MODULE_0__.useState)(false);const{0:nftData,1:setNftData}=(0,react__WEBPACK_IMPORTED_MODULE_0__.useState)(null);const handleMint=async e=>{e.preventDefault();if(!wallet.startsWith("0x")||wallet.length!==42){alert("Please enter a valid Ethereum wallet address (0x...)");return;}setLoading(true);setNftData(null);try{const mintFunction=(0,firebase_functions__WEBPACK_IMPORTED_MODULE_1__/* .httpsCallable */ .Qg)(_firebase__WEBPACK_IMPORTED_MODULE_2__/* .functions */ .C,"mintSilverbackSupport");const result=await mintFunction({walletAddress:wallet});setNftData(result.data);}catch(err){console.error("Minting error:",err);alert("Handshake connection failed.");}finally{setLoading(false);}};return/*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0___default().createElement("div",{className:"bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-inner text-white max-w-2xl mx-auto my-8"}," ",/*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0___default().createElement("h2",{className:"text-3xl font-bold mb-2"},"\uD83C\uDFAE Sovereign Gaming Module")," ",/*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0___default().createElement("p",{className:"text-slate-400 mb-6"},"Connect your identity ledger node to authorize your supporter attributes.")," ",/*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0___default().createElement("form",{onSubmit:handleMint,className:"space-y-4"}," ",/*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0___default().createElement("div",null," ",/*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0___default().createElement("label",{htmlFor:"walletAddressInput",className:"block text-sm font-mono text-cyan-400 mb-2"},"ENTER WALLET IDENTITY ADDRESS")," ",/*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0___default().createElement("input",{id:"walletAddressInput",type:"text",value:wallet,onChange:e=>setWallet(e.target.value),placeholder:"0x...",className:"w-full bg-slate-950 border border-slate-800 rounded-xl p-4 text-emerald-400 font-mono focus:outline-none focus:border-cyan-500",disabled:loading})," ")," ",/*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0___default().createElement("button",{type:"submit",className:"w-full bg-cyan-600 hover:bg-cyan-500 text-white font-bold p-4 rounded-xl transition duration-200",disabled:loading}," ",loading?"⏳ Authorizing Ledger Node...":"🦍 Claim Sovereign Handshake ($1 Mint)"," ")," ")," ",nftData&&/*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0___default().createElement("div",{className:"mt-8 p-6 bg-slate-950 border border-emerald-800/30 rounded-2xl"}," ",/*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0___default().createElement("h3",{className:"text-xl font-bold text-emerald-400 mb-2"},"\uD83C\uDF89 Identity Beacon Minted Successfully!")," ",/*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0___default().createElement("div",{className:"grid grid-cols-3 gap-3 mt-4"}," ",(_nftData$attributes=nftData.attributes)===null||_nftData$attributes===void 0?void 0:_nftData$attributes.map((attr,i)=>/*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0___default().createElement("div",{key:i,className:"bg-slate-900 border border-slate-800 rounded-xl p-3 text-center"}," ",/*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0___default().createElement("span",{className:"block text-xs text-slate-500 font-mono uppercase"},attr.trait_type)," ",/*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_0___default().createElement("span",{className:"text-sm font-bold text-slate-200"},attr.value)," "))," ")," ")," ");};/* harmony default export */ const __WEBPACK_DEFAULT_EXPORT__ = (Gaming);

/***/ })

};
;
//# sourceMappingURL=component---src-pages-gaming-js.js.map