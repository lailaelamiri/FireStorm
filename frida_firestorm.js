Java.perform(function() {
    function getPassword() {
        console.log("[*] Looking for MainActivity instances...");
        Java.choose('com.pwnsec.firestorm.MainActivity', {
            onMatch: function(instance) {
                console.log("[+] Found instance: " + instance);
                try {
                    var pass = instance.Password();
                    console.log("=================================");
                    console.log("[+] Firebase password: " + pass);
                    console.log("=================================");
                } catch(e) {
                    console.log("[-] Error calling Password(): " + e);
                }
            },
            onComplete: function() {
                console.log("[*] Search complete.");
            }
        });
    }

    setTimeout(getPassword, 4000);
});