const data = JSON.parse(localStorage.getItem("pendingBooking") || "null");
    const titleEl = document.getElementById("package-title");
    const detailsEl = document.getElementById("package-details");
    const imgEl = document.getElementById("pkgImg");

    const peopleEl = document.getElementById("people");
    const singleEl = document.getElementById("singleRooms");
    const doubleEl = document.getElementById("doubleRooms");
    const familyEl = document.getElementById("familyRooms");

    const tTransport = document.getElementById("tTransport");
    const tFullBoard = document.getElementById("tFullBoard");
    const tAccommodation = document.getElementById("tAccommodation");
    const tGrand = document.getElementById("tGrand");
    const errEl = document.getElementById("err");
    const confirmBtn = document.getElementById("confirmBooking");

    
    const M = { single: 1, double: 1.5, family: 2.25 };

    if (!data || !data.packageID) {
      titleEl.textContent = "No package selected!";
      errEl.hidden = false;
      errEl.textContent = "Please go back and choose a package.";
      confirmBtn.disabled = true;
    } else {
      titleEl.textContent = `${data.location}, ${data.packageName}`;
      detailsEl.textContent = `Per person: Transport ${data.transportPerPerson} Tk, Full board ${data.fullBoardPerPerson} Tk • Per room: Accommodation (Single base) ${data.accommodationPerRoomSingleBase} Tk`;
      if (data.image) { imgEl.src = data.image; imgEl.alt = `${data.location} - ${data.packageName}`; }
      updateTotals();
    }

    function updateTotals() {
      const people = clampInt(peopleEl.value, 1);
      const singles = clampInt(singleEl.value, 0);
      const doubles = clampInt(doubleEl.value, 0);
      const familys = clampInt(familyEl.value, 0);

      // capacity rules
      const minCap = singles * 1 + doubles * 2 + familys * 3;
      const maxCap = singles * 1 + doubles * 2 + familys * 4;

      // totals
      const transportTotal = data.transportPerPerson * people;
      const fullBoardTotal = data.fullBoardPerPerson * people;
      const accBase = data.accommodationPerRoomSingleBase;
      const accTotal = Math.round(singles * accBase * M.single + doubles * accBase * M.double + familys * accBase * M.family);
      const grand = transportTotal + fullBoardTotal + accTotal;

      // update UI
      tTransport.textContent = `${transportTotal} Tk`;
      tFullBoard.textContent = `${fullBoardTotal} Tk`;
      tAccommodation.textContent = `${accTotal} Tk`;
      tGrand.textContent = `${grand} Tk`;

      // validation
      const roomsSelected = (singles + doubles + familys) > 0;
      const okRange = people >= minCap && people <= maxCap;
      if (!roomsSelected) {
        showError("Please select at least one room.");
        return;
      }
      if (!okRange) {
        showError(`Persons (${people}) must be between min capacity ${minCap} and max capacity ${maxCap} for selected rooms.`);
        return;
      }
      hideError();
      confirmBtn.disabled = false;

      // attach final payload
      confirmBtn.onclick = () => {
        const user = JSON.parse(localStorage.getItem("currentUser") || "null");
        if (!user || !user.email) {
          alert("You need to sign in before booking.");
          window.location.href = "user.html?mode=signin";
          return;
        }
        const payload = {
          ...data,
          people,
          rooms: { single: singles, double: doubles, family: familys },
          totals: {
            transport: transportTotal,
            fullBoard: fullBoardTotal,
            accommodation: accTotal,
            grand
          },
          time: Date.now()
        };
        localStorage.setItem("pendingBooking", JSON.stringify(payload));
        window.location.href = "payment.html";
      };
    }

    function clampInt(v, min) {
      const n = parseInt(v, 10);
      return isNaN(n) ? min : Math.max(min, n);
    }
    function showError(msg) {
      errEl.hidden = false;
      errEl.textContent = msg;
      confirmBtn.disabled = true;
    }
    function hideError() {
      errEl.hidden = true;
      errEl.textContent = "";
    }

    [peopleEl, singleEl, doubleEl, familyEl].forEach(el => el.addEventListener("input", updateTotals));
