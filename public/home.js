// Destination tiles, built from the packages in the database.
api("/packages").then((list) => {
  const places = new Map();
  list.forEach((p) => {
    const price = p.transportCost + p.fullBoardCost;
    const old = places.get(p.location);
    if (!old || price < old.price) places.set(p.location, { image: p.image, price });
  });
  document.getElementById("places").innerHTML = [...places].map(([name, p]) => `
    <a class="place" href="travelPackages.html#${encodeURIComponent(name)}">
      <img src="${escapeHtml(p.image || "images/sundarban.jpg")}" alt="">
      <span>${escapeHtml(name)}<small>Transport and meals from ${p.price} Tk per person, rooms extra</small></span>
    </a>`).join("");
}).catch((err) => (document.getElementById("places").textContent = err.message));
