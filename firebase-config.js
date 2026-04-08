// firebase-config.js - Configuração do Firebase para SAKE Hamburgueria

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getFirestore, collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// SUAS CREDENCIAIS DO FIREBASE
const firebaseConfig = {
    apiKey: "AIzaSyAvtQ4C67evZpvZrEO-8RQZnA4_gKr4d6M",
    authDomain: "sake-hamburgueria.firebaseapp.com",
    projectId: "sake-hamburgueria",
    storageBucket: "sake-hamburgueria.firebasestorage.app",
    messagingSenderId: "857134657785",
    appId: "1:857134657785:web:270bd819cdf5f71de73228"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

export {
    db,
    collection,
    doc,
    getDoc,
    getDocs,
    setDoc,
    updateDoc,
    deleteDoc,
    onSnapshot
};