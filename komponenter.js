/* Egen A-Frame-komponent. Laddas före scenen. */
(function () {
  'use strict';
  // Panelen följer med långsamt när man vrider på huvudet, så att knapparna alltid går att hitta.
  AFRAME.registerComponent('folj-blick', {
    init: function () {
      this.foljer = true;
      this.kvat = new THREE.Quaternion();
      this.pos = new THREE.Vector3();
      this.euler = new THREE.Euler();
    },
    centrera: function () { this.foljer = true; },
    tick: function (t, dt) {
      var kamera = this.el.sceneEl.camera;
      if (!kamera || !dt) { return; }
      kamera.getWorldQuaternion(this.kvat);
      kamera.getWorldPosition(this.pos);
      this.euler.setFromQuaternion(this.kvat, 'YXZ');
      var o = this.el.object3D;
      var skillnad = this.euler.y - o.rotation.y;
      while (skillnad > Math.PI) { skillnad -= 2 * Math.PI; }
      while (skillnad < -Math.PI) { skillnad += 2 * Math.PI; }
      if (Math.abs(skillnad) > 1.0) { this.foljer = true; }
      if (this.foljer) {
        o.rotation.y += skillnad * Math.min(1, dt / 250);
        if (Math.abs(skillnad) < 0.03) { this.foljer = false; }
      }
      o.position.set(this.pos.x, this.pos.y, this.pos.z);
    }
  });

})();
