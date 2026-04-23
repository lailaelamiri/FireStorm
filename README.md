# LAB 18 — FireStorm — Write-up

> **PWNsec CTF** · Reverse Engineering · Frida · Firebase Authentication

---

## Objectif

Forcer l'exécution d'une méthode Java morte dans une application Android avec **Frida** pour extraire un mot de passe généré dynamiquement par une bibliothèque native, puis s'authentifier sur **Firebase** pour récupérer le flag.

**Flag final :** `PWNSEC{C0ngr4ts_Th4t_w45_4N_345y_P4$$w0rd_t0_G3t!!!_0R_!5_!t???}`

---

## Outils utilisés

| Outil | Rôle |
|---|---|
| `adb` | Installer l'APK et communiquer avec l'émulateur |
| Android Emulator (Pixel 6 API 37 — x86_64) | Environnement d'exécution Android |
| JADX-GUI | Décompiler le code Java de l'APK |
| Frida 17.9.1 | Instrumenter l'application à l'exécution |
| frida-server-17.9.1-android-x86_64 | Agent Frida sur l'émulateur |
| Python 3.14 + pyrebase4 | S'authentifier sur Firebase et lire le flag |

---

## Partie 1 — Découverte de l'application

### Étape 1 — Installer l'APK

```bash
adb install FireStorm.apk
```

Vérification de l'installation :

```bash
adb shell pm list packages | findstr firestorm
# → package:com.pwnsec.firestorm
```

---

### Étape 2 — Analyse statique avec JADX

```bash
jadx-gui FireStorm.apk
```

Navigation : `com.pwnsec.firestorm → MainActivity`

Dans `MainActivity`, une méthode `Password()` est présente mais **jamais appelée** dans le flux normal de l'application (ni dans `onCreate`, ni dans les listeners de boutons) :

```java
public String Password() {
    String s1 = getString(R.string.s1);
    String s2 = getString(R.string.s2);
    // ... autres strings depuis strings.xml ...
    String randomPart = generateRandomStrings(...); // → libfirestorm.so
    return s1 + s2 + randomPart + ...;
}
```

Le mot-clé `native` sur `generateRandomStrings` signifie que **la partie dynamique du mot de passe est générée dans `libfirestorm.so`**.

>  **Capture 1 — Méthode Password() dans JADX (jamais appelée)**
<img width="1919" height="1023" alt="image" src="https://github.com/user-attachments/assets/37a9ea80-09ee-494a-b048-19e7bf2a31ab" />

---

### Étape 3 — Données Firebase extraites de strings.xml

Dans `res/values/strings.xml`, les informations de connexion Firebase sont présentes en clair :

```xml
<string name="firebase_api_key">AIzaSyAXsK0qsx4RuLSA9C8IPSWd0eQ67HVHuJY</string>
<string name="firebase_email">TK757567@pwnsec.xyz</string>
<string name="firebase_database_url">https://firestorm-9d3db-default-rtdb.firebaseio.com</string>
```

>  **Capture 2 — strings.xml dans JADX avec email et apiKey Firebase**
<img width="1123" height="51" alt="image" src="https://github.com/user-attachments/assets/2be0d2aa-ce7a-444a-af4b-cc06a92a80d3" />

---

## Partie 2 — Mise en place de Frida

### Étape 4 — Vérification de l'architecture de l'émulateur

```bash
adb shell getprop ro.product.cpu.abi
# → x86_64
```

Le fichier `frida-server-17.9.1-android-x86_64` est donc le bon binaire.

---

### Étape 5 — Déploiement de frida-server

```bash
# Redémarrer ADB en root pour avoir les permissions nécessaires
adb root

# Pousser frida-server sur l'émulateur
adb push frida-server-17.9.1-android-x86_64 /data/local/tmp/frida-server

# Donner les droits d'exécution
adb shell chmod +x /data/local/tmp/frida-server

# Démarrer frida-server en arrière-plan
adb shell "pkill frida-server; sleep 1; /data/local/tmp/frida-server &"
```

Vérification que Frida voit bien l'émulateur :

```bash
frida-ps -U
# → liste des processus Android affichée
```

>  **Capture 3 — frida-ps -U : liste des processus Android**
<img width="947" height="928" alt="image" src="https://github.com/user-attachments/assets/c7c19993-db47-4260-afde-9573654cafe2" />

---

## Partie 3 — Extraction du mot de passe avec Frida

### Étape 6 — Script Frida

Fichier `frida_firestorm.js` :

```javascript
Java.perform(function() {

    function getPassword() {
        console.log("[*] Recherche d'instances de MainActivity...");

        Java.choose('com.pwnsec.firestorm.MainActivity', {

            onMatch: function(instance) {
                console.log("[+] Instance trouvée : " + instance);
                try {
                    var pass = instance.Password();
                    console.log("=================================");
                    console.log("[+] Firebase password: " + pass);
                    console.log("=================================");
                } catch(e) {
                    console.log("[-] Erreur : " + e);
                }
            },

            onComplete: function() {
                console.log("[*] Recherche terminée.");
            }
        });
    }

    // Délai pour laisser le temps à libfirestorm.so de se charger
    setTimeout(getPassword, 4000);
});
```

Points clés du script :

- `Java.choose()` parcourt la mémoire à la recherche d'instances vivantes de `MainActivity`
- `instance.Password()` appelle directement la méthode cachée, ce qui déclenche également l'appel natif vers `libfirestorm.so`
- `setTimeout(..., 4000)` laisse 4 secondes à l'app pour charger la librairie native

---

### Étape 7 — Lancement et attachement

```bash
# Lancer l'application
adb shell monkey -p com.pwnsec.firestorm 1

# Obtenir le PID de l'application
adb shell pidof com.pwnsec.firestorm
# → 7924

# Attacher Frida par PID
frida -U -p 7924 -l "D:\S2\programmation mobile\frida_firestorm.js"
```

---

### Étape 8 — Résultat : mot de passe extrait

```
[Android Emulator 5554::PID::7924]
[*] Recherche d'instances de MainActivity...
[+] Instance trouvée : com.pwnsec.firestorm.MainActivity@83ba3ea
=================================
[+] Firebase password: C7_dotpsC7t7f_._In_i.IdttpaofoaIIdIdnndIfC
=================================
[*] Recherche terminée.
```

>  **Capture 4 — Frida : mot de passe Firebase extrait**
<img width="958" height="529" alt="image" src="https://github.com/user-attachments/assets/b080485a-56a6-4e5b-a404-69d968aac82b" />

---

## Partie 4 — Authentification Firebase et récupération du flag

### Étape 9 — Script Python

Fichier `get_flag.py` :

```python
import pyrebase

config = {
    "apiKey": "AIzaSyAXsK0qsx4RuLSA9C8IPSWd0eQ67HVHuJY",
    "authDomain": "firestorm-9d3db.firebaseapp.com",
    "databaseURL": "https://firestorm-9d3db-default-rtdb.firebaseio.com",
    "storageBucket": "firestorm-9d3db.appspot.com",
    "projectId": "firestorm-9d3db"
}

firebase = pyrebase.initialize_app(config)
auth = firebase.auth()

email = "TK757567@pwnsec.xyz"
password = "C7_dotpsC7t7f_._In_i.IdttpaofoaIIdIdnndIfC"

user = auth.sign_in_with_email_and_password(email, password)
print("[+] Authentification réussie!")

db = firebase.database()
flag_data = db.get(user['idToken'])
print("[+] FLAG:")
print(flag_data.val())
```

---

### Étape 10 — Exécution et flag

```bash
python get_flag.py
```

Résultat :

```
[+] Authenticated successfully!
[+] FLAG:
PWNSEC{C0ngr4ts_Th4t_w45_4N_345y_P4$$w0rd_t0_G3t!!!_0R_!5_!t???}
```

>  **Capture 5 — Flag récupéré depuis Firebase Realtime Database**
<img width="1311" height="528" alt="Screenshot 2026-04-23 214227" src="https://github.com/user-attachments/assets/540c14a0-30d9-4702-9318-b8328c4ff3b6" />

---

## Schéma du flux d'analyse

```
MainActivity (Java)
    └─→ Password()  ← méthode jamais appelée normalement
            ├─→ getString(R.string.sX)        → strings statiques
            └─→ generateRandomStrings()  [native]
                    └─→ libfirestorm.so        → partie dynamique
                            └─→ mot de passe final assemblé
                                    └─→ Firebase Auth (email + password)
                                            └─→ Realtime Database
                                                    └─→ FLAG
```

---

## Conclusion

Ce lab illustre une technique classique en sécurité mobile : **cacher une logique sensible dans du code mort** que l'application ne déclenche jamais normalement. Frida permet de contourner cette protection en appelant directement la méthode sur une instance vivante de la classe, en dehors de tout flux prévu.

Méthode appliquée :
1. Identifier la méthode `Password()` dans JADX — présente mais inactive
2. Repérer l'appel natif vers `libfirestorm.so` qui génère une partie dynamique
3. Extraire les credentials Firebase depuis `strings.xml`
4. Instrumenter l'application avec Frida pour forcer l'appel de `Password()`
5. Utiliser le mot de passe obtenu pour s'authentifier sur Firebase
6. Lire le flag depuis la Realtime Database

---

## Références

- [Frida — Documentation officielle](https://frida.re/docs/home/)
- [JADX — GitHub](https://github.com/skylot/jadx)
- [Firebase REST Auth](https://firebase.google.com/docs/reference/rest/auth)
- [pyrebase4 — GitHub](https://github.com/nhorvath/Pyrebase4)
