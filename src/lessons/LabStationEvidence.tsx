import sheets from './ursLabSheets.json';
import type {LabId} from './ursLab';

// Each entry follows the three outcomes of the original station worksheet.
const evidence:Record<LabId,[string,string,string]>={
  LV01:['Na Nanu pokaži USB, D13 i ugrađenu LED.','U Arduino IDE-u pokaži odabranu pločicu i port.','Prenesi program i u Word zapiši poruku pri 9600 baud te izmjereni ritam.'],
  LV02:['Na spojenom OLED-u pokaži napajanje i dvije I2C žice.','Pokaži vlastitu oznaku, razred i promjenu prikaza kroz nekoliko sekundi.','Prati SDA i SCL do Nana. Objasni kojim se vodom prenose podaci, a kojim takt.'],
  LV03:['Zapiši očitanja LM35 i DS18B20 pri istoj temperaturi okoline.','Za jedan uzorak prikaži račun od ADC očitanja preko napona do °C. Pokaži podatkovni vod DS18B20.','Uz razliku u °C navedi uvjete mjerenja i mogući izvor razlike.'],
  LV04:['Pokaži koji podatkovni pin pripada DHT11, a koji DHT22.','U istim uvjetima zapiši temperaturu i relativnu vlažnost obaju senzora s jedinicama.','U simulatoru izazovi nevaljano očitanje jednog senzora. U istom retku označi rezultat drugoga.'],
  LV05:['Na sklopu prati SDA i SCL od Nana preko pretvornika razina do AHT10.','U istome retku označi pet temperatura i tri vlažnosti. Uz svaki stupac upiši senzor i jedinicu.','Za deset ciklusa prikaži broj valjanih uzoraka, prosjek i odstupanje. Objasni postupak kada se pojavi ERR.'],
  LV06:['Nastavniku pokaži signalni vod, napajanje serva i zajedničku masu prema listu za postaju.','Za tri položaja potenciometra usporedi ulaz, zadani kut i opaženi položaj.','Prati put PWM signala od Nana do serva i pokaži odakle servo dobiva energiju.'],
  LV07:['Pokaži relej i TFT. Objasni što svaki mijenja ili prikazuje.','Nakon pritiska usporedi pokaznik releja s tekstom i bojom na TFT-u.','Kratko pritisni pa drži tipku. Zapiši koliko se puta promijenilo stanje.'],
  LV08:['Zapiši temperaturu i tlak BMP180 s mjernim jedinicama.','Pomakni potenciometar. Označi koji podatak predstavlja zadanu razinu, a koje mjeri senzor.','Pokaži redovit prikaz i prijavu nedostupnog senzora.'],
  LV09:['Na postaji izmjeri ADC za svjetlo i mrak pa obrazloži vlastite pragove. U simulatoru se ispituju 200 i 650 ADC jedinica.','Usporedi stanje pri zatamnjenju i osvjetljenju. Zapiši očitanje pri preklapanju.','Istoj vrijednosti između pragova približi se iz oba smjera. Objasni oba opažena stanja.'],
  LV10:['Očitaj adresu i kod dviju tipki svojega daljinskog.','Poveži jednu tipku s uključenjem, a drugu s isključenjem releja. Prikaži dva odgovarajuća okvira.','Drži tipku pa pošalji drugu, nepoznatu naredbu. Usporedi zapise s brojem promjena releja.'],
  LV11:['Zapiši oba praga i stanje releja kada se ulaz nalazi između njih.','Pokaži što u pokusu predstavlja izmjerenu razinu i čime je zadaješ. Objasni kako bi stvarni sustav dobio povratnu informaciju.','Ispitaj rubne vrijednosti rastućim i padajućim ulazom. Za svaku zapiši stanje izlaza.'],
  LV12:['Zabilježi slijed SPREMNO, RAD i GOTOVO nakon pritiska tipke.','Pokaži gdje se pamti početno vrijeme. Tijekom odbrojavanja provjeri odziv na tipku.','U posebnom pokusu ispitaj prekid, zatim stanku i nastavak. Usporedi preostalo vrijeme prije i poslije stanke.'],
  LV13:['Uz istu zadanu vrijednost zapiši temperaturu i odluku o grijanju za dva različita mjerenja.','Ispitaj vrijednosti točno na oba praga i neposredno između njih.','U simulatoru izazovi nevaljano mjerenje i zabilježi izlaz pri kvaru i nakon oporavka.'],
  LV14:['Prije uključivanja nastavniku pokaži odvojeno napajanje pogona i zajedničku masu prema listu za postaju.','Zapiši četiri para PWM i opažena vrtnja, uključujući nulu.','U simulatoru pokaži što izlaz radi nakon pritiska i otpuštanja STOP-a te što se događa nakon reseta s potenciometrom na nuli.'],
  LV15:['Na postaji pokaži četiri upravljačka voda i zasebno napajanje sklopa ULN2003 prema Wordu.','Prati pobudu IN1–IN4 i zapiši zadani broj polukoraka.','Označi početni položaj osovine. Nakon promjene broja i smjera usporedi opaženi pomak s predviđanjem.'],
  LV15B:['Na postaji pokaži STEP, DIR i EN. Objasni što se događa ako se promijeni samo DIR.','Uz zabilježenu postavku motora i mikrokoraka izračunaj pomak iz broja impulsa.','Označi osovinu i usporedi stvarni pomak s izračunom. Navedi kako bi mogao potvrditi stvarni položaj.'],
  LV16:['U CODESYS-u ili u dogovorenom simulatoru prati jedan PLC ciklus od očitanja ulaza do izlaza MOTOR.','Zabilježi ulaze i izlaz za START, STOP i gubitak zaštitnog dopuštenja.','Vrati dopuštenje bez novog START-a. Usporedi stanje s pokusom nakon novog pritiska START.']
};
export function LabStationEvidence({id}:{id:LabId}) {
  return <details><summary>Ishodi i dokazi koje pregledava nastavnik</summary>
    <dl>{sheets[id].goals.map((goal,i)=><div key={goal}><dt>{goal}</dt><dd>{evidence[id][i]}</dd></div>)}</dl>
  </details>;
}
