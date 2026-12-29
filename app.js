import { initializeApp } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithPopup, onAuthStateChanged, updateProfile, signOut } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-auth.js";
import { getFirestore, doc, setDoc, getDoc, collection, query, where, orderBy, limit, onSnapshot, addDoc, serverTimestamp, getDocs } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const $ = id => document.getElementById(id);
const app = initializeApp(firebaseConfig), auth = getAuth(app), db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();
let authMode="login", currentUser=null, activeConversation=null, activePeer=null, stopConversations=null, stopMessages=null, conversations=[], pendingProfileInput=null;
const defaultAvatar = "https://www.gravatar.com/avatar/?d=identicon&s=96";
const cleanUsername = value => value.toLowerCase().replace(/[^a-z0-9_]/g,"").slice(0,20);
function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2600)}
function showError(message){$("auth-error").textContent=message}
function friendlyError(error){const map={"auth/email-already-in-use":"Email này đã được đăng ký.","auth/invalid-email":"Email không hợp lệ.","auth/weak-password":"Mật khẩu cần ít nhất 6 ký tự.","auth/invalid-credential":"Email hoặc mật khẩu không đúng.","auth/popup-closed-by-user":"Bạn đã đóng cửa sổ đăng nhập Google.","auth/unauthorized-domain":"Domain chưa được thêm vào Authorized domains trong Firebase."};return map[error.code]||error.message||"Có lỗi xảy ra."}
function setAuthMode(mode){authMode=mode;document.querySelectorAll("[data-auth-tab]").forEach(b=>b.classList.toggle("active",b.dataset.authTab===mode));$("name-wrap").classList.toggle("hidden",mode!=="register");$("username-wrap").classList.toggle("hidden",mode!=="register");$("auth-submit").textContent=mode==="register"?"Tạo tài khoản":"Đăng nhập";$("password").autocomplete=mode==="register"?"new-password":"current-password";showError("")}
document.querySelectorAll("[data-auth-tab]").forEach(b=>b.addEventListener("click",()=>setAuthMode(b.dataset.authTab)));
async function ensureProfile(user, name, username){
  const ref=doc(db,"users",user.uid), snap=await getDoc(ref);
  if(snap.exists()) return snap.data();
  const base=cleanUsername(username || user.displayName || user.email?.split("@")[0] || "kyzenuser") || "kyzenuser";
  const profile={uid:user.uid,displayName:name||user.displayName||"KYZEN User",username:base+"_"+user.uid.slice(0,4),photoURL:user.photoURL||defaultAvatar,bio:"",createdAt:serverTimestamp()};
  await setDoc(ref,profile);return profile;
}
$("auth-form").addEventListener("submit",async e=>{e.preventDefault();showError("");const email=$("email").value.trim(),password=$("password").value;
 try{
  if(authMode==="register"){
   const name=$("display-name").value.trim(), username=cleanUsername($("username").value);
   if(!name||username.length<3) throw new Error("Tên hiển thị và username (ít nhất 3 ký tự) là bắt buộc.");
   pendingProfileInput={name,username};const cred=await createUserWithEmailAndPassword(auth,email,password);await updateProfile(cred.user,{displayName:name});await ensureProfile(cred.user,name,username);pendingProfileInput=null;
  }else{await signInWithEmailAndPassword(auth,email,password)}
 }catch(err){showError(friendlyError(err))}
});
$("google-btn").addEventListener("click",async()=>{showError("");try{const result=await signInWithPopup(auth,googleProvider);await ensureProfile(result.user)}catch(err){showError(friendlyError(err))}});
$("logout-btn").addEventListener("click",()=>signOut(auth));
$("settings-btn").addEventListener("click",()=>toast("Cài đặt hồ sơ sẽ được bổ sung ở phiên bản tiếp theo."));
function openModal(){$("modal-backdrop").classList.remove("hidden");$("user-search-input").focus()}
function closeModal(){$("modal-backdrop").classList.add("hidden");$("user-search-result").innerHTML=""}
$("new-chat-btn").addEventListener("click",openModal);$("new-chat-rail").addEventListener("click",openModal);$("welcome-new-chat").addEventListener("click",openModal);$("modal-close").addEventListener("click",closeModal);$("modal-backdrop").addEventListener("click",e=>{if(e.target===$("modal-backdrop"))closeModal()});
$("user-search-form").addEventListener("submit",async e=>{e.preventDefault();const username=cleanUsername($("user-search-input").value).replace(/^@/,"");const result=$("user-search-result");result.innerHTML='<p class="empty-hint">Đang tìm...</p>';
 try{const q=query(collection(db,"users"),where("username","==",username),limit(1));const snap=await getDocs(q);const found=snap.docs.map(d=>d.data()).find(u=>u.uid!==currentUser.uid);
 if(!found){result.innerHTML='<p class="empty-hint">Không tìm thấy username này.</p>';return}
 const row=document.createElement("div");row.className="result-user";const img=document.createElement("img");img.className="avatar";img.src=found.photoURL||defaultAvatar;img.alt="";const info=document.createElement("div");const b=document.createElement("b");b.textContent=found.displayName;const small=document.createElement("small");small.textContent="@"+found.username;info.append(b,small);const btn=document.createElement("button");btn.className="primary";btn.textContent="Nhắn tin";btn.onclick=async()=>{await openConversation(found);closeModal()};row.append(img,info,btn);result.replaceChildren(row);
 }catch(err){result.textContent=friendlyError(err)}});
function conversationId(a,b){return [a,b].sort().join("_")}
async function openConversation(peer){const id=conversationId(currentUser.uid,peer.uid);const ref=doc(db,"conversations",id);const snap=await getDoc(ref);
 if(!snap.exists()) await setDoc(ref,{participants:[currentUser.uid,peer.uid],createdAt:serverTimestamp(),lastMessage:"",lastMessageAt:serverTimestamp(),lastSender:currentUser.uid});
 activeConversation=id;activePeer=peer;$("welcome-panel").classList.add("hidden");$("active-chat").classList.remove("hidden");$("peer-name").textContent=peer.displayName;$("peer-handle").textContent="@"+peer.username;$("peer-avatar").src=peer.photoURL||defaultAvatar;document.querySelector(".conversation-panel")?.classList.add("mobile-open");if(stopMessages)stopMessages();
 const msgs=query(collection(db,"conversations",id,"messages"),orderBy("createdAt","asc"),limit(250));stopMessages=onSnapshot(msgs,s=>{const box=$("messages");box.innerHTML="";if(s.empty){box.innerHTML='<div class="empty-hint">Hãy gửi lời chào đầu tiên!</div>';return}for(const d of s.docs){const m=d.data(),el=document.createElement("div");el.className="message "+(m.senderId===currentUser.uid?"mine":"theirs");const body=document.createElement("div");body.textContent=m.text;const time=document.createElement("time");time.textContent=m.createdAt?.toDate?m.createdAt.toDate().toLocaleString("vi-VN",{hour:"2-digit",minute:"2-digit",day:"2-digit",month:"2-digit"}):"Vừa gửi";el.append(body,time);box.append(el)}box.scrollTop=box.scrollHeight});
 renderConversations();
}
$("message-form").addEventListener("submit",async e=>{e.preventDefault();if(!activeConversation)return;const input=$("message-input"),textValue=input.value.trim();if(!textValue)return;input.value="";
 try{const convRef=doc(db,"conversations",activeConversation);await addDoc(collection(db,"conversations",activeConversation,"messages"),{senderId:currentUser.uid,text:textValue,createdAt:serverTimestamp()});await setDoc(convRef,{lastMessage:textValue,lastMessageAt:serverTimestamp(),lastSender:currentUser.uid},{merge:true})}catch(err){toast("Không gửi được: "+friendlyError(err));input.value=textValue}});
$("message-input").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();$("message-form").requestSubmit()}});
async function renderConversations(){if(!currentUser)return;try{const q=query(collection(db,"conversations"),where("participants","array-contains",currentUser.uid),orderBy("lastMessageAt","desc"),limit(50));if(stopConversations)stopConversations();stopConversations=onSnapshot(q,async snap=>{const list=$("conversation-list");list.innerHTML="";conversations=[];for(const d of snap.docs){const c=d.data(),peerId=c.participants.find(id=>id!==currentUser.uid);if(!peerId)continue;const p=await getDoc(doc(db,"users",peerId));if(!p.exists())continue;const peer=p.data();conversations.push({id:d.id,peer,lastMessage:c.lastMessage||""});const btn=document.createElement("button");btn.className="conversation-item"+(activeConversation===d.id?" active":"");const img=document.createElement("img");img.className="avatar";img.src=peer.photoURL||defaultAvatar;const info=document.createElement("div");const b=document.createElement("b");b.textContent=peer.displayName;const sm=document.createElement("small");sm.textContent=c.lastMessage||"Bắt đầu trò chuyện";info.append(b,sm);btn.append(img,info);btn.onclick=()=>openConversation(peer);list.append(btn)}if(!snap.size)list.innerHTML='<div class="empty-hint">Chưa có cuộc trò chuyện. Nhấn ＋ để tìm người dùng.</div>'})}catch(err){toast(friendlyError(err))}}
$("conversation-search").addEventListener("input",e=>{const term=e.target.value.toLowerCase();document.querySelectorAll(".conversation-item").forEach(el=>el.style.display=el.textContent.toLowerCase().includes(term)?"flex":"none")});
onAuthStateChanged(auth,async user=>{currentUser=user;if(!user){$("auth-screen").classList.remove("hidden");$("chat-screen").classList.add("hidden");if(stopConversations)stopConversations();if(stopMessages)stopMessages();return}
 try{const profile=await ensureProfile(user,pendingProfileInput?.name,pendingProfileInput?.username);$("auth-screen").classList.add("hidden");$("chat-screen").classList.remove("hidden");$("profile-name").textContent=profile.displayName;$("profile-handle").textContent="@"+profile.username;$("profile-avatar").src=profile.photoURL||defaultAvatar;$("rail-avatar").src=profile.photoURL||defaultAvatar;renderConversations()}catch(err){toast("Không tải được hồ sơ: "+friendlyError(err))}});
import {
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs
} from "https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js";

import { db } from "./firebase-config.js";
import { auth } from "./firebase-config.js";
// Tìm kiếm người dùng KYZEN CHAT
export async function searchUsers(keyword) {
    const currentUser = auth.currentUser;

    if (!currentUser) {
        throw new Error("Bạn cần đăng nhập trước.");
    }

    const term = keyword.trim().toLowerCase();

    if (term.length < 2) {
        return [];
    }

    const usersRef = collection(db, "users");

    const usersQuery = query(
        usersRef,
        orderBy("usernameLower"),
        where("usernameLower", ">=", term),
        where("usernameLower", "<=", term + "\uf8ff"),
        limit(20)
    );

    const snapshot = await getDocs(usersQuery);

    return snapshot.docs
        .filter(doc => doc.id !== currentUser.uid)
        .map(doc => ({
            uid: doc.id,
            ...doc.data()
        }));
}
