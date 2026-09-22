function MockComponent() {
  return null;
}
MockComponent.default = MockComponent;
MockComponent.__esModule = true;

const methods = [
  'initializeApp', 'getApps', 'getApp', 'getAuth', 'connectAuthEmulator', 'initializeAuth',
  'getFirestore', 'initializeFirestore', 'collection', 'doc', 'getDoc', 'getDocs',
  'query', 'where', 'orderBy', 'limit', 'setDoc', 'addDoc', 'updateDoc', 'deleteDoc', 'onSnapshot'
];

methods.forEach(m => {
  MockComponent[m] = () => ({});
});

export const auth = MockComponent;
export const initializeApp = MockComponent.initializeApp;
export const getApps = MockComponent.getApps;
export const getApp = MockComponent.getApp;
export const getAuth = MockComponent.getAuth;
export const connectAuthEmulator = MockComponent.connectAuthEmulator;
export const initializeAuth = MockComponent.initializeAuth;
export const getFirestore = MockComponent.getFirestore;
export const initializeFirestore = MockComponent.initializeFirestore;
export const collection = MockComponent.collection;
export const doc = MockComponent.doc;
export const getDoc = MockComponent.getDoc;
export const getDocs = MockComponent.getDocs;
export const query = MockComponent.query;
export const where = MockComponent.where;
export const orderBy = MockComponent.orderBy;
export const limit = MockComponent.limit;
export const setDoc = MockComponent.setDoc;
export const addDoc = MockComponent.addDoc;
export const updateDoc = MockComponent.updateDoc;
export const deleteDoc = MockComponent.deleteDoc;
export const onSnapshot = MockComponent.onSnapshot;

export default MockComponent;