/* ==========================================================================
   Meridian Ledger — Data layer
   Firebase initialisation, session handling and Firestore operations for
   profiles, transactions, savings goals and business teams.

   Data model
   ----------
   users/{uid}                     profile (account type, currency, theme)
   users/{uid}/transactions/{id}   individual records
   users/{uid}/goals/{id}          individual savings goals
   businesses/{businessId}         business record
   businesses/{id}/members/{uid}   team membership and role
   businesses/{id}/invites/{id}    pending invitation by email address
   businesses/{id}/transactions/{id}
   ========================================================================== */

window.ML = window.ML || {};

(function (ML) {
  "use strict";

  var u = ML.util;

  var db = null;
  var session = { user: null, profile: null, email: null };
  var readyResolve;
  var ready = new Promise(function (resolve) {
    readyResolve = resolve;
  });
  var initialised = false;

  /* ----------------------------------------------------------------------
     Initialisation
     ---------------------------------------------------------------------- */

  function init() {
    if (initialised) return;
    initialised = true;

    if (!window.FIREBASE_CONFIGURED || typeof firebase === "undefined") {
      readyResolve(session);
      return;
    }

    firebase.initializeApp(window.FIREBASE_CONFIG);
    db = firebase.firestore();

    firebase.auth().onAuthStateChanged(function (user) {
      var tasks = Promise.resolve(null);

      if (user) {
        tasks = loadProfile(user).then(function (profile) {
          return profile;
        });
      }

      tasks.then(function (profile) {
        session = user
          ? { user: user, profile: profile, email: user.email }
          : { user: null, profile: null, email: null };
        ML.session = session;
        readyResolve(session);
        listeners.forEach(function (fn) {
          try {
            fn(session);
          } catch (err) {
            /* Listener errors are isolated from the auth pipeline. */
          }
        });
      });
    });
  }

  var listeners = [];

  /** Subscribe to session changes (sign in, sign out, profile updates). */
  function onSessionChange(fn) {
    listeners.push(fn);
  }

  function waitForSession() {
    init();
    return ready.then(function () {
      return session;
    });
  }

  function requireDb() {
    if (!db) throw new Error("Firebase is not configured.");
    return db;
  }

  /* ----------------------------------------------------------------------
     Profiles
     ---------------------------------------------------------------------- */

  function profileRef(uid) {
    return requireDb().collection("users").doc(uid);
  }

  function loadProfile(user) {
    var ref = profileRef(user.uid);
    return ref.get().then(function (snap) {
      if (snap.exists) {
        var data = snap.data();
        applyProfilePreferences(data);
        return data;
      }
      /* Fallback profile — the sign-up flow normally creates this document. */
      var fallback = {
        name: user.displayName || (user.email || "").split("@")[0],
        email: user.email || "",
        accountType: "individual",
        currency: "NGN",
        theme: "system",
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      };
      return ref.set(fallback).then(function () {
        return fallback;
      });
    });
  }

  function applyProfilePreferences(profile) {
    if (profile && profile.theme && ML.theme.getPreference() === "system") {
      /* Adopt a saved account preference only when the visitor has not
         expressed a local choice on this device. */
      if (profile.theme === "light" || profile.theme === "dark") {
        var stored = null;
        try {
          stored = window.localStorage.getItem("meridian-theme");
        } catch (err) {
          stored = null;
        }
        if (!stored) ML.theme.set(profile.theme);
      }
    }
  }

  function saveProfile(patch) {
    if (!session.user) return Promise.reject(new Error("Not authenticated."));
    return profileRef(session.user.uid).update(patch).then(function () {
      session.profile = Object.assign({}, session.profile, patch);
      ML.session = session;
      ML.session.profile = session.profile;
      listeners.forEach(function (fn) {
        fn(session);
      });
      return session.profile;
    });
  }

  /* ----------------------------------------------------------------------
     Collection helpers — individual vs. business scope
     ---------------------------------------------------------------------- */

  function isBusiness() {
    return !!(session.profile && session.profile.accountType === "business");
  }

  function businessId() {
    return session.profile && session.profile.businessId;
  }

  /** Root of the transaction / goal store that belongs to this account. */
  function recordRoot() {
    if (isBusiness() && businessId()) {
      return requireDb().collection("businesses").doc(businessId());
    }
    return profileRef(session.user.uid);
  }

  function transactionsRef() {
    return recordRoot().collection("transactions");
  }

  function goalsRef() {
    return recordRoot().collection("goals");
  }

  function membersRef() {
    return requireDb().collection("businesses").doc(businessId()).collection("members");
  }

  function invitesRef() {
    return requireDb().collection("businesses").doc(businessId()).collection("invites");
  }

  /* ----------------------------------------------------------------------
     Role permissions (mirrored by the Firestore security rules)
     ---------------------------------------------------------------------- */

  function role() {
    if (!isBusiness()) return "Owner";
    return (session.profile && session.profile.role) || "Viewer";
  }

  /** Owner, Manager and Staff may record financial data. */
  function canEditRecords() {
    var r = role();
    return r === "Owner" || r === "Manager" || r === "Staff";
  }

  /** Owner and Manager may administer the team. */
  function canManageTeam() {
    var r = role();
    return r === "Owner" || r === "Manager";
  }

  function isOwner() {
    return role() === "Owner";
  }

  /* ----------------------------------------------------------------------
     Transactions
     ---------------------------------------------------------------------- */

  function sortByDateDesc(a, b) {
    if (a.date === b.date) return (b.createdAtMs || 0) - (a.createdAtMs || 0);
    return a.date < b.date ? 1 : -1;
  }

  function normaliseTransaction(data) {
    data.amount = Number(data.amount) || 0;
    data.createdAtMs = data.createdAtMs || (data.createdAt ? data.createdAt.toMillis() : 0);
    return data;
  }

  function listTransactions() {
    return transactionsRef()
      .get()
      .then(function (snap) {
        var rows = [];
        snap.forEach(function (doc) {
          var data = normaliseTransaction(doc.data());
          data.id = doc.id;
          rows.push(data);
        });
        return rows.sort(sortByDateDesc);
      });
  }

  function addTransaction(payload) {
    var data = Object.assign({}, payload, {
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      createdAtMs: Date.now(),
      createdBy: session.user.uid,
    });
    return transactionsRef()
      .add(data)
      .then(function (ref) {
        data.id = ref.id;
        return data;
      });
  }

  function updateTransaction(id, payload) {
    return transactionsRef().doc(id).update(payload);
  }

  function deleteTransaction(id) {
    return transactionsRef().doc(id).delete();
  }

  /**
   * Reinstate a deleted record under its original document id.
   * Used by the "Undo" action shown after a deletion.
   * @param {string} id
   * @param {Object} data the row as captured before deletion
   */
  function restoreTransaction(id, data) {
    var payload = Object.assign({}, data);
    delete payload.id;
    return transactionsRef().doc(id).set(payload);
  }

  /* ----------------------------------------------------------------------
     Savings goals
     ---------------------------------------------------------------------- */

  function listGoals() {
    return goalsRef()
      .get()
      .then(function (snap) {
        var rows = [];
        snap.forEach(function (doc) {
          var data = doc.data();
          data.id = doc.id;
          data.target = Number(data.target) || 0;
          data.saved = Number(data.saved) || 0;
          rows.push(data);
        });
        return rows.sort(function (a, b) {
          return (b.createdAtMs || 0) - (a.createdAtMs || 0);
        });
      });
  }

  function addGoal(payload) {
    var data = Object.assign({}, payload, {
      saved: 0,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      createdAtMs: Date.now(),
      createdBy: session.user.uid,
    });
    return goalsRef()
      .add(data)
      .then(function (ref) {
        data.id = ref.id;
        return data;
      });
  }

  function contributeToGoal(id, amount) {
    return goalsRef().doc(id).update({
      saved: firebase.firestore.FieldValue.increment(Number(amount) || 0),
    });
  }

  function deleteGoal(id) {
    return goalsRef().doc(id).delete();
  }

  /**
   * Reinstate a deleted savings goal under its original document id,
   * including its recorded progress. Used by the "Undo" action.
   * @param {string} id
   * @param {Object} data the goal as captured before deletion
   */
  function restoreGoal(id, data) {
    var payload = Object.assign({}, data);
    delete payload.id;
    return goalsRef().doc(id).set(payload);
  }

  /* ----------------------------------------------------------------------
     Business — creation, team and invitations
     ---------------------------------------------------------------------- */

  function createBusiness(name) {
    var ref = requireDb().collection("businesses").doc();
    var batch = requireDb().batch();

    batch.set(ref, {
      name: name,
      ownerId: session.user.uid,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    });

    batch.set(ref.collection("members").doc(session.user.uid), {
      role: "Owner",
      name: session.profile.name || "",
      email: session.user.email || "",
      joinedAt: firebase.firestore.FieldValue.serverTimestamp(),
    });

    return batch.commit().then(function () {
      return ref.id;
    });
  }

  function listMembers() {
    return membersRef()
      .get()
      .then(function (snap) {
        var rows = [];
        snap.forEach(function (doc) {
          var data = doc.data();
          data.uid = doc.id;
          rows.push(data);
        });
        var order = { Owner: 0, Manager: 1, Staff: 2, Viewer: 3 };
        return rows.sort(function (a, b) {
          return (order[a.role] || 9) - (order[b.role] || 9);
        });
      });
  }

  function updateMemberRole(uid, nextRole) {
    return membersRef().doc(uid).update({ role: nextRole });
  }

  function removeMember(uid) {
    if (uid === session.user.uid) {
      return Promise.reject(new Error("The business owner cannot be removed."));
    }
    return membersRef().doc(uid).delete();
  }

  function inviteMember(email, nextRole) {
    return invitesRef()
      .doc(email.toLowerCase())
      .set({
        email: email.toLowerCase(),
        role: nextRole,
        invitedBy: session.user.uid,
        invitedByName: session.profile.name || "",
        businessName: session.profile.businessName || "",
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      })
      .then(function () {
        return email.toLowerCase();
      });
  }

  function listInvites() {
    return invitesRef()
      .get()
      .then(function (snap) {
        var rows = [];
        snap.forEach(function (doc) {
          var data = doc.data();
          data.id = doc.id;
          rows.push(data);
        });
        return rows;
      });
  }

  function revokeInvite(id) {
    return invitesRef().doc(id).delete();
  }

  /**
   * Join every business that has invited the signed-in email address.
   * Called after sign-in and sign-up.
   * @returns {Promise<Array<{name: string, role: string}>>}
   */
  function processPendingInvites() {
    if (!session.user || !session.user.email) return Promise.resolve([]);
    var email = session.user.email.toLowerCase();

    return requireDb()
      .collectionGroup("invites")
      .where("email", "==", email)
      .get()
      .then(function (snap) {
        if (snap.empty) return [];
        var batch = requireDb().batch();
        var joined = [];

        snap.forEach(function (doc) {
          var invite = doc.data();
          var bizRef = doc.ref.parent.parent;
          batch.set(bizRef.collection("members").doc(session.user.uid), {
            role: invite.role || "Viewer",
            name: session.profile.name || "",
            email: email,
            joinedAt: firebase.firestore.FieldValue.serverTimestamp(),
          });
          batch.delete(doc.ref);
          joined.push({ name: invite.businessName || "a business", role: invite.role || "Viewer" });
        });

        /* A profile belongs to one business at a time; adopt the first. */
        var first = snap.docs[0].ref.parent.parent;
        batch.update(profileRef(session.user.uid), {
          accountType: "business",
          businessId: first.id,
          businessName: snap.docs[0].data().businessName || "",
          role: snap.docs[0].data().role || "Viewer",
        });

        return batch.commit().then(function () {
          return loadProfile(session.user).then(function (profile) {
            session.profile = profile;
            ML.session = session;
            return joined;
          });
        });
      })
      .catch(function () {
        /* Rules may deny the collection-group query when no invitation
           matches; that is an expected, non-fatal condition. */
        return [];
      });
  }

  /** Detach the signed-in member from the current business. */
  function leaveBusiness() {
    var uid = session.user.uid;
    var bizRef = requireDb().collection("businesses").doc(businessId());
    var batch = requireDb().batch();
    batch.delete(bizRef.collection("members").doc(uid));
    batch.update(profileRef(uid), {
      businessId: firebase.firestore.FieldValue.delete(),
      businessName: firebase.firestore.FieldValue.delete(),
      role: firebase.firestore.FieldValue.delete(),
      accountType: "individual",
    });
    return batch.commit();
  }

  /* ----------------------------------------------------------------------
     Authentication
     ---------------------------------------------------------------------- */

  function signUp(name, email, password, accountType, businessName) {
    return firebase
      .auth()
      .createUserWithEmailAndPassword(email, password)
      .then(function (credential) {
        var uid = credential.user.uid;
        var profile = {
          name: name,
          email: email,
          accountType: accountType,
          currency: "NGN",
          theme: ML.theme.getPreference(),
          createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        };

        var batch = requireDb().batch();
        batch.set(profileRef(uid), profile);

        if (accountType === "business") {
          var bizRef = requireDb().collection("businesses").doc();
          batch.set(bizRef, {
            name: businessName,
            ownerId: uid,
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
          });
          batch.set(bizRef.collection("members").doc(uid), {
            role: "Owner",
            name: name,
            email: email,
            joinedAt: firebase.firestore.FieldValue.serverTimestamp(),
          });
          profile.businessId = bizRef.id;
          profile.businessName = businessName;
          profile.role = "Owner";
          batch.update(profileRef(uid), {
            businessId: bizRef.id,
            businessName: businessName,
            role: "Owner",
          });
        }

        return batch.commit().then(function () {
          session.profile = profile;
          return credential.user;
        });
      });
  }

  function signIn(email, password) {
    return firebase.auth().signInWithEmailAndPassword(email, password);
  }

  function sendPasswordReset(email) {
    return firebase.auth().sendPasswordResetEmail(email);
  }

  function signOut() {
    return firebase.auth().signOut().then(function () {
      session = { user: null, profile: null, email: null };
      ML.session = session;
    });
  }

  function updatePassword(password) {
    return session.user.updatePassword(password);
  }

  ML.session = session;
  ML.store = {
    init: init,
    onSessionChange: onSessionChange,
    waitForSession: waitForSession,
    saveProfile: saveProfile,
    isBusiness: isBusiness,
    role: role,
    canEditRecords: canEditRecords,
    canManageTeam: canManageTeam,
    isOwner: isOwner,
    listTransactions: listTransactions,
    addTransaction: addTransaction,
    updateTransaction: updateTransaction,
    deleteTransaction: deleteTransaction,
    restoreTransaction: restoreTransaction,
    listGoals: listGoals,
    addGoal: addGoal,
    contributeToGoal: contributeToGoal,
    deleteGoal: deleteGoal,
    restoreGoal: restoreGoal,
    createBusiness: createBusiness,
    listMembers: listMembers,
    updateMemberRole: updateMemberRole,
    removeMember: removeMember,
    inviteMember: inviteMember,
    listInvites: listInvites,
    revokeInvite: revokeInvite,
    processPendingInvites: processPendingInvites,
    leaveBusiness: leaveBusiness,
    signUp: signUp,
    signIn: signIn,
    sendPasswordReset: sendPasswordReset,
    signOut: signOut,
    updatePassword: updatePassword,
  };
})(window.ML);
