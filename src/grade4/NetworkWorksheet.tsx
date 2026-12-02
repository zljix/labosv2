export function NetworkWorksheet({gateway,prediction,onPrediction,readOnly}:{
  gateway:boolean;prediction:string;onPrediction:(value:string)=>void;readOnly:boolean;
}){
  return <>
    <p>Čvor šalje paket T1 s temperaturom 24 °C. Paket je isporučen kad stigne do usluge. Za BLE pristupnik prosljeđuje paket s kratke bežične veze u mrežu. Udaljenost se mjeri od čvora do prve prijamne točke.</p>
    <div className="g4-scroll"><table><caption>Vrijednosti nastavnog modela za jedan pokušaj slanja</caption>
      <thead><tr><th>Veza</th><th>Doseg (m)</th><th>Energija (mJ)</th></tr></thead>
      <tbody><tr><td>Wi-Fi</td><td>80</td><td>18</td></tr><tr><td>BLE</td><td>15</td><td>2</td></tr><tr><td>NB-IoT</td><td>2000</td><td>9</td></tr></tbody></table></div>
    <p>Na samoj granici dosega veza još radi. Energija je procjena modela za svaki pokušaj, uključujući neuspješan.</p>
    <h3>Prvi školski sat · uvjeti slanja i pokus A</h3>
    <ol>
      <li><strong>Predviđanje · 10 min.</strong> {gateway?'U plasteniku je prvi položaj čvora 10 m od prijamne točke, a drugi 120 m. Predvidi koje veze mogu isporučiti paket s oba položaja kada su mreža i pristupnik dostupni.':'Čvor je 10 m od prijamne točke. Predvidi koje će veze isporučiti paket uz dostupnu mrežu i pristupnik te koja će pritom potrošiti najmanje energije.'}</li>
      <li><strong>Vođeni pokus · 20 min.</strong> Pokreni zadani niz i zabilježi pokus A. {gateway?'Za BLE nađi retke na 10 i 120 m. Usporedi isporuku i razlog dok je pristupnik uključen.':'Pronađi paket T1 u sva tri retka. Usporedi udaljenosti, isporuku i procjenu energije za svaku vezu.'}</li>
      <li><strong>Provjera granice · 15 min.</strong> Započni novi trag. Odaberi BLE, uključi mrežu i pristupnik. Tipkom „Izvedi korak” pošalji paket najprije na 15 m, zatim na 16 m. U zapisnik upiši odluku u oba slučaja i objasni razliku.</li>
    </ol>
    <label>Moje predviđanje prije pokusa A<textarea disabled={readOnly} maxLength={2000}
      value={prediction} onChange={event=>onPrediction(event.target.value)}/></label>
    <h3>Drugi školski sat · kontrolirana usporedba i odluka</h3>
    <ol>
      <li><strong>Pokus B · 20 min.</strong> {gateway?'Isključi „Pristupnik dostupan” pa odaberi „Ponovi A s odabranim pristupnikom”.':'Upiši udaljenost 120 m pa odaberi „Ponovi A na odabranoj udaljenosti”.'} Zabilježi pokus B. Usporedi iste retke pokusa A i B i u zaključak upiši gdje se isporuka promijenila.</li>
      <li><strong>Samostalna provjera · 15 min.</strong> Odaberi Wi-Fi na 10 m. Isključi mrežu i izvedi korak, zatim je uključi i ponovi slanje. {gateway?'Za svako mjesto u plasteniku predloži vezu uz dostupnu mrežu i pristupnik. Među uspješnim vezama odaberi onu s najmanjom energijom.':'Objasni zašto isporuka može izostati i unutar dosega. Usporedi energiju uspješnih veza na 10 i 120 m.'}</li>
      <li><strong>Predaja · 10 min.</strong> U zapisniku navedi udaljenosti, dostupnost mreže i razlog odabira. Preuzmi Word zapisnik i provjeri ima li tvoje predviđanje, obje tablice i zaključak.</li>
    </ol>
  </>;
}
