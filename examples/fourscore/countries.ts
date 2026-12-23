// Every UN member state plus a few more, with real cities. Names come from a regional pool, so they are
// plausible rather than exact, and health care and tuition are simplified to free or not free.

export type Region = 'temperate' | 'northern' | 'mediterranean' | 'desert' | 'tropical' | 'eastasia';

export interface Country {
  name: string;
  cities: string[];
  f: string[];
  m: string[];
  surnames: string[];
  /** Skin palette indexes, repeated to weight them. */
  skins: number[];
  region: Region;
  freeHealth: boolean;
  freeUniversity: boolean;
  /** You can be born into, or crowned in, a royal family here. */
  monarchy: boolean;
}

/** first names (f) | first names (m) | surnames | skins | region */
const POOLS: Record<string, string> = {
  us: 'Ava Grace Naomi Harper Maya Ruth Stella Jasmine Claire June|Ethan Marcus Caleb Owen Julian Theo Isaac Wesley Dean Hugo|Carter Nguyen Brooks Ramirez Sullivan Hayes Coleman Kim Foster Whitaker|012345|temperate',
  uk: 'Imogen Freya Poppy Aisha Beatrice Niamh Edith Zara Martha Elsie|Alfie Rohan Callum Rhys Arthur Kwame Angus Toby Stanley Idris|Ashworth Patel Hughes MacLeod Barker Okafor Pemberton Shaw Whitby Doyle|00124|temperate',
  ng: 'Amara Ngozi Folake Zainab Chioma Temi Halima Ifeoma Bisi Adaeze|Chidi Tunde Emeka Musa Kunle Obinna Segun Ibrahim Femi Dayo|Adeyemi Okonkwo Balogun Eze Abubakar Nwosu Afolabi Danjuma Obi Lawal|455|tropical',
  in: 'Ananya Priya Meera Kavya Diya Lakshmi Isha Nandini Rukmini Tara|Arjun Vikram Rohan Dev Kabir Sanjay Aditya Nikhil Ravi Farhan|Sharma Iyer Banerjee Reddy Khan Mehta Nair Kulkarni Singh Das|2334|tropical',
  br: 'Beatriz Larissa Camila Helena Luana Marina Yara Rafaela Clara Bruna|Thiago Rafael Caio Mateus Davi Bruno Luiz Heitor Otávio Renato|Silva Moreira Cardoso Barros Ribeiro Teixeira Nogueira Campos Rocha Pinto|1234|tropical',
  jp: 'Yui Hana Sakura Aoi Mio Rin Haruka Emi Nanami Chiyo|Haruto Ren Sota Kenji Daiki Yuto Takumi Hiroshi Kaito Akira|Tanaka Sato Yamamoto Kobayashi Ito Nakamura Mori Fujita Ogawa Hayashi|011|eastasia',
  es: 'Valentina Ximena Lucía Renata Itzel Paola Carmen Abril Elena Frida|Mateo Diego Emiliano Joaquín Andrés Santiago Rubén Tomás Iker Pablo|Hernández Flores Vargas Castillo Rojas Medina Aguilar Ortega Luna Salazar|123|tropical',
  de: 'Lena Greta Marlene Elif Frieda Johanna Mila Klara Leyla Romy|Jonas Emil Anton Can Moritz Felix Karl Matthis Lukas Oskar|Becker Yilmaz Vogel Hartmann Krause Lindner Brandt Keller Winter Schuster|0012|temperate',
  fr: 'Camille Manon Chloé Inès Juliette Léa Margaux Amina Élise Zoé|Louis Hugo Mathis Karim Antoine Baptiste Rémi Étienne Lucas Yanis|Moreau Lefèvre Dubois Benali Girard Laurent Rousseau Fontaine Mercier Petit|00124|temperate',
  it: 'Giulia Chiara Francesca Martina Sofia Alessia Bianca Elena Greta Viola|Lorenzo Matteo Luca Marco Davide Pietro Nicolò Enzo Dario Paolo|Rossi Conti Greco Marino Ricci Bruno Gallo Costa Ferrara Serra|0112|mediterranean',
  ib: 'Inés Marta Lucía Carla Alba Noa Rocío Teresa Mariana Leonor|Álvaro Hugo Martín Javier Sergio Tiago Duarte Iván Rui Nuno|García Navarro Romero Vidal Ferreira Santos Molina Marques Iglesias Lopes|0112|mediterranean',
  nl: 'Sanne Lotte Fleur Anouk Noor Eva Femke Maud Roos Lieke|Daan Sem Bram Thijs Lars Jasper Milan Ruben Joris Stijn|Bakker Visser Jansen Peeters Claes Maes Smit Mulder Dekker Janssens|0012|temperate',
  no: 'Astrid Ingrid Saga Freja Maja Linnea Signe Aino Elin Sunna|Erik Magnus Aksel Nils Oskar Mikkel Sven Eero Gustav Leif|Andersen Lindqvist Berg Holm Nielsen Virtanen Dahl Eriksson Strand Lund|0001|northern',
  sl: 'Anna Zofia Katarina Milena Olena Jana Irina Petra Vesna Daria|Jakub Tomasz Milan Andrii Viktor Marek Luka Pavel Stefan Nikola|Novak Kowalski Petrov Horvat Melnyk Dvořák Jovanović Ivanov Marin Popov|0011|northern',
  ba: 'Emilija Liepa Marta Elza Kertu Liis Ieva Rasa Anna Laura|Jonas Lukas Roberts Karlis Rasmus Markus Tomas Mantas Janis Kristjan|Kazlauskas Ozols Tamm Petrauskas Kalniņš Saar Balodis Sepp Jankauskas Bērziņš|0001|northern',
  gr: 'Eleni Maria Katerina Sofia Ioanna Arta Elira Despina Danae Zoi|Giorgos Nikos Dimitris Kostas Yannis Arben Ilir Andreas Petros Stavros|Papadakis Georgiou Nikolaidis Hoxha Ioannou Vlachos Pappas Leka Christou Zervas|0112|mediterranean',
  ro: 'Ioana Andreea Elena Maria Bianca Zsófia Eszter Réka Alina Daria|Andrei Mihai Bence Gábor Alexandru Radu Ion Máté Vlad Stefan|Popescu Ionescu Nagy Kovács Rusu Munteanu Szabó Dumitru Tóth Ceban|0011|temperate',
  tr: 'Zeynep Elif Defne Leyla Aylin Aysel Nigar Dilara Selin Melis|Emre Mehmet Can Murat Kerem Rashad Elvin Burak Ozan Tural|Yılmaz Demir Kaya Aliyev Çelik Mammadov Aydın Arslan Huseynov Koç|0112|mediterranean',
  ca: 'Nino Ani Mariam Lusine Tamar Anahit Salome Narine Ketevan Gayane|Giorgi Davit Levan Tigran Armen Luka Hayk Irakli Narek Sandro|Beridze Petrosyan Kapanadze Sargsyan Gelashvili Grigoryan Lomidze Hakobyan Tsiklauri Avetisyan|0112|temperate',
  ce: 'Aigerim Dilnoza Aisulu Madina Gulnara Zarina Nargiza Aizada Kamila Oyuun|Nursultan Timur Aziz Bakyt Rustam Jasur Daniyar Farrukh Bat Azamat|Akhmetov Karimov Sultanov Rahimov Bekov Nazarov Ismoilov Omarov Yusupov Saparov|112|northern',
  ar: 'Layla Noor Fatima Yasmin Salma Hala Mariam Rania Dana Aya|Omar Youssef Khalid Karim Hassan Tariq Samir Faisal Ziad Nabil|Haddad Mansour Al-Rashid Khoury Farouk Nasser Saleh Aziz Hamdan Bakri|1223|desert',
  pe: 'Shirin Parisa Nasrin Laleh Farah Maryam Zahra Roya Mina Soraya|Dariush Reza Kamran Amir Farid Navid Babak Hamid Wali Karim|Ahmadi Hosseini Rahimi Karimi Moradi Noori Azizi Jafari Sadeghi Habibi|1223|desert',
  il: 'Noa Tamar Yael Shira Maya Adi Talia Rivka Hila Amal|Noam Ariel Yosef Eitan Daniel Amit Omer Lior Rami Gil|Cohen Levi Mizrahi Peretz Biton Friedman Katz Azoulay Shapira Nasser|0123|mediterranean',
  pk: 'Ayesha Fatima Hira Sana Nusrat Farzana Mahnoor Rima Sadia Zara|Ali Hamza Bilal Usman Rafiq Tanvir Imran Fahim Saad Arif|Ahmed Khan Malik Hossain Rahman Chowdhury Butt Qureshi Islam Sheikh|2334|tropical',
  la: 'Sanduni Amaya Sita Pema Aishath Nimali Dechen Sunita Kamala Tashi|Nuwan Kasun Bikash Tenzin Ibrahim Sunil Karma Suresh Dorji Ashan|Perera Fernando Thapa Gurung Silva Dorji Shrestha Wangchuk Mohamed Bandara|2334|tropical',
  cn: 'Mei Xinyi Jing Yan Lihua Ting Yuxi Hui Shu Fang|Wei Jun Hao Ming Tao Lei Bo Jian Yifan Cheng|Wang Li Zhang Chen Liu Huang Zhao Wu Lin Zhou|011|eastasia',
  kr: 'Jiwoo Seoyeon Minji Hayoon Soomin Yuna Eunji Dahye Jisoo Haeun|Minjun Jihoon Seojun Hyunwoo Dohyun Taeyang Joon Sungmin Woojin Kihoon|Kim Lee Park Choi Jung Kang Yoon Lim Han Shin|001|eastasia',
  vn: 'Linh Mai Huong Sopheap Malee Kanya Trang Dao Chantha Ploy|Minh Duc Somchai Dara Anan Tuan Sovann Phuc Kiet Aung|Tran Pham Saetang Sok Bounmy Le Chea Srisai Vo Hla|1223|tropical',
  my: 'Siti Putri Dewi Maria Angela Aisyah Rina Jasmine Ligaya Nurul|Adi Budi Jose Rizal Farid Hafiz Paolo Agus Miguel Iskandar|Santos Reyes Wijaya Rahman Tan Cruz Hassan Santoso Lim Abdullah|1223|tropical',
  oc: 'Olivia Matilda Aroha Isla Ruby Leilani Zoe Mere Talia Sienna|Jack Lachlan Tane Noah Cooper Finn Manaia Hunter Archie Sione|Walker Mitchell Ngata Campbell Tamihana Nguyen Harris Fraser Kelly Baker|00123|temperate',
  pi: 'Sina Leilani Mere Ana Losa Talia Vika Moana Litia Salote|Sione Tevita Ioane Semisi Manu Jone Viliami Tomasi Peni Lani|Tuilagi Vunipola Leota Fonua Naivalu Tau Matai Kila Sapolu Teo|3344|tropical',
  fw: 'Awa Fatou Aminata Mariama Aïssatou Binta Khady Adjoa Nana Rokia|Moussa Ousmane Mamadou Ibrahima Kofi Cheikh Abdou Issa Yao Seydou|Diallo Traoré Ndiaye Keita Mensah Touré Koné Cissé Sow Diop|455|tropical',
  ec: 'Wanjiru Akinyi Neema Aisha Hirut Saba Imani Zuri Grace Amina|Kamau Otieno Juma Dawit Abebe Baraka Musa Yonas Joseph Hassan|Mwangi Ochieng Tesfaye Mushi Odhiambo Bekele Kato Abdi Haile Nkurunziza|3455|tropical',
  sa: 'Thandiwe Lerato Naledi Zanele Chipo Tendai Mpho Nomsa Rudo Anika|Sipho Thabo Tendai Kagiso Mandla Farai Bongani Tapiwa Pieter Lwazi|Dlamini Nkosi Moyo Mokoena Ndlovu Botha Banda Phiri Khumalo Molefe|12455|temperate',
  cc: 'Esperança Grâce Marie Divine Rosa Chantal Ana Solange Merveille Lídia|Jean Patrice João Christian Manuel Serge Didier António Hervé Alain|Mbeki Ilunga dos_Santos Nguema Kabila Mabika Tchoumi Fernandes Obiang Biya|455|tropical',
  cb: 'Keisha Shanice Marcia Tianna Roseline Kerry-Ann Simone Alicia Mirlande Joy|Andre Damian Jerome Marlon Wilner Delroy Kareem Trevor Jean Shaquille|Campbell Joseph Baptiste Charles Pierre Williams Brown Alexander Clarke Thomas|2455|tropical',
};

/** name|cities|pool|flags: h free health care, u free university, k monarchy, or a region letter override */
const DATA = `United States|Chicago,Austin,Portland,Atlanta,New York,Los Angeles|us|
Canada|Toronto,Montreal,Vancouver,Halifax|us|hN
Mexico|Oaxaca,Monterrey,Puebla,Mérida,Mexico City|es|hu
Guatemala|Guatemala City,Quetzaltenango|es|
Belize|Belize City,Belmopan|cb|
Honduras|Tegucigalpa,San Pedro Sula|es|
El Salvador|San Salvador,Santa Ana|es|
Nicaragua|Managua,León|es|
Costa Rica|San José,Alajuela|es|h
Panama|Panama City,David|es|
Cuba|Havana,Santiago de Cuba|es|hu
Jamaica|Kingston,Montego Bay|cb|h
Haiti|Port-au-Prince,Cap-Haïtien|cb|
Dominican Republic|Santo Domingo,Santiago de los Caballeros|es|
Bahamas|Nassau,Freeport|cb|
Barbados|Bridgetown,Speightstown|cb|h
Trinidad and Tobago|Port of Spain,San Fernando|cb|hu
Saint Lucia|Castries,Vieux Fort|cb|
Grenada|St. George's,Gouyave|cb|
Saint Vincent and the Grenadines|Kingstown,Georgetown|cb|
Antigua and Barbuda|St. John's,All Saints|cb|
Dominica|Roseau,Portsmouth|cb|
Saint Kitts and Nevis|Basseterre,Charlestown|cb|
Brazil|Recife,São Paulo,Salvador,Curitiba,Rio de Janeiro|br|hu
Argentina|Buenos Aires,Córdoba,Rosario|es|huT
Chile|Santiago,Valparaíso,Concepción|es|T
Colombia|Bogotá,Medellín,Cali|es|h
Peru|Lima,Arequipa,Cusco|es|
Venezuela|Caracas,Maracaibo|es|u
Ecuador|Quito,Guayaquil,Cuenca|es|u
Bolivia|La Paz,Santa Cruz de la Sierra|es|
Paraguay|Asunción,Encarnación|es|
Uruguay|Montevideo,Salto|es|uT
Guyana|Georgetown,Linden|cb|
Suriname|Paramaribo,Lelydorp|cb|
United Kingdom|Leeds,Bristol,Glasgow,Cardiff,London,Belfast|uk|hk
Ireland|Dublin,Cork,Galway|uk|h
France|Lyon,Paris,Marseille,Nantes|fr|h
Germany|Leipzig,Hamburg,Bremen,Cologne,Berlin|de|hu
Austria|Vienna,Graz,Salzburg|de|hu
Switzerland|Zurich,Geneva,Bern|de|
Liechtenstein|Vaduz,Schaan|de|hk
Luxembourg|Luxembourg City,Esch-sur-Alzette|fr|hk
Belgium|Ghent,Antwerp,Brussels|nl|hk
Netherlands|Rotterdam,Utrecht,Amsterdam|nl|hk
Monaco|Monte Carlo,La Condamine|fr|hkM
Andorra|Andorra la Vella,Escaldes|ib|h
Spain|Valencia,Seville,Madrid,Barcelona|ib|hk
Portugal|Porto,Lisbon,Braga|ib|h
Italy|Naples,Turin,Bologna,Rome|it|h
San Marino|San Marino,Serravalle|it|h
Vatican City|Vatican City|it|h
Malta|Valletta,Sliema|it|hu
Denmark|Aarhus,Copenhagen,Odense|no|huk
Norway|Bergen,Oslo,Trondheim|no|huk
Sweden|Gothenburg,Stockholm,Malmö|no|huk
Finland|Tampere,Helsinki,Turku|no|hu
Iceland|Reykjavík,Akureyri|no|hu
Estonia|Tallinn,Tartu|ba|hu
Latvia|Riga,Daugavpils|ba|h
Lithuania|Vilnius,Kaunas|ba|h
Poland|Kraków,Gdańsk,Warsaw,Łódź|sl|hu
Czechia|Brno,Prague,Ostrava|sl|hu
Slovakia|Bratislava,Košice|sl|hu
Slovenia|Ljubljana,Maribor|sl|hu
Croatia|Zagreb,Split|sl|hM
Bosnia and Herzegovina|Sarajevo,Mostar|sl|h
Serbia|Belgrade,Novi Sad|sl|h
Montenegro|Podgorica,Kotor|sl|hM
North Macedonia|Skopje,Ohrid|sl|h
Kosovo|Pristina,Prizren|gr|h
Albania|Tirana,Durrës|gr|h
Greece|Thessaloniki,Athens,Patras|gr|hu
Cyprus|Nicosia,Limassol|gr|h
Bulgaria|Sofia,Plovdiv,Varna|sl|h
Romania|Cluj-Napoca,Bucharest,Timișoara|ro|h
Hungary|Budapest,Debrecen,Szeged|ro|h
Moldova|Chișinău,Bălți|ro|h
Ukraine|Lviv,Kyiv,Odesa|sl|h
Belarus|Minsk,Brest|sl|h
Russia|Kazan,Moscow,Saint Petersburg,Novosibirsk|sl|h
Turkey|Izmir,Istanbul,Ankara|tr|hu
Georgia|Tbilisi,Batumi|ca|h
Armenia|Yerevan,Gyumri|ca|
Azerbaijan|Baku,Ganja|tr|h
Kazakhstan|Almaty,Astana|ce|h
Uzbekistan|Tashkent,Samarkand|ce|h
Turkmenistan|Ashgabat,Mary|ce|
Kyrgyzstan|Bishkek,Osh|ce|
Tajikistan|Dushanbe,Khujand|ce|
Mongolia|Ulaanbaatar,Erdenet|ce|h
Syria|Damascus,Aleppo|ar|
Lebanon|Beirut,Tripoli|ar|M
Israel|Haifa,Tel Aviv,Jerusalem|il|h
Palestine|Ramallah,Gaza City,Nablus|ar|
Jordan|Amman,Irbid|ar|k
Iraq|Baghdad,Basra,Erbil|ar|h
Iran|Isfahan,Tehran,Shiraz|pe|h
Saudi Arabia|Jeddah,Riyadh|ar|huk
Kuwait|Kuwait City,Hawalli|ar|huk
Bahrain|Manama,Muharraq|ar|hk
Qatar|Doha,Al Wakrah|ar|hk
United Arab Emirates|Dubai,Abu Dhabi,Sharjah|ar|hk
Oman|Muscat,Salalah|ar|huk
Yemen|Sanaa,Aden|ar|
Afghanistan|Kabul,Herat|pe|
Pakistan|Lahore,Karachi,Islamabad|pk|
India|Pune,Kolkata,Bengaluru,Jaipur,Mumbai,Delhi|in|h
Bangladesh|Dhaka,Chittagong,Sylhet|pk|
Sri Lanka|Colombo,Kandy,Galle|la|hu
Nepal|Kathmandu,Pokhara|la|
Bhutan|Thimphu,Paro|la|huk
Maldives|Malé,Addu City|la|h
China|Chengdu,Shanghai,Beijing,Guangzhou|cn|
Taiwan|Taipei,Kaohsiung,Tainan|cn|h
Japan|Osaka,Sapporo,Kyoto,Fukuoka,Tokyo|jp|hk
South Korea|Busan,Seoul,Daegu|kr|h
North Korea|Pyongyang,Hamhung|kr|h
Vietnam|Hanoi,Ho Chi Minh City,Da Nang|vn|
Laos|Vientiane,Luang Prabang|vn|
Cambodia|Phnom Penh,Siem Reap|vn|k
Thailand|Chiang Mai,Bangkok|vn|hk
Myanmar|Yangon,Mandalay|vn|
Malaysia|Kuala Lumpur,George Town|my|hk
Singapore|Singapore|my|h
Brunei|Bandar Seri Begawan,Kuala Belait|my|huk
Indonesia|Yogyakarta,Jakarta,Bandung|my|h
Philippines|Cebu City,Manila,Davao City|my|hu
Timor-Leste|Dili,Baucau|my|h
Australia|Melbourne,Sydney,Perth,Brisbane|oc|h
New Zealand|Wellington,Auckland,Dunedin|oc|h
Papua New Guinea|Port Moresby,Lae|pi|
Fiji|Suva,Nadi|pi|h
Solomon Islands|Honiara,Auki|pi|h
Vanuatu|Port Vila,Luganville|pi|
Samoa|Apia,Salelologa|pi|
Tonga|Nukuʻalofa,Neiafu|pi|hk
Kiribati|South Tarawa,Betio|pi|h
Tuvalu|Funafuti,Asau|pi|h
Nauru|Yaren,Aiwo|pi|h
Palau|Koror,Ngerulmud|pi|
Micronesia|Palikir,Weno|pi|
Marshall Islands|Majuro,Ebeye|pi|
Egypt|Alexandria,Cairo,Luxor|ar|u
Libya|Tripoli,Benghazi|ar|hu
Tunisia|Tunis,Sfax|ar|uM
Algeria|Oran,Algiers|ar|hu
Morocco|Marrakesh,Casablanca,Fez|ar|uk
Sudan|Khartoum,Omdurman|ar|
South Sudan|Juba,Wau|ec|
Ethiopia|Addis Ababa,Bahir Dar|ec|
Eritrea|Asmara,Massawa|ec|
Djibouti|Djibouti City,Ali Sabieh|ec|
Somalia|Mogadishu,Hargeisa|ec|
Kenya|Nairobi,Mombasa,Kisumu|ec|
Uganda|Kampala,Entebbe|ec|
Tanzania|Dar es Salaam,Arusha,Dodoma|ec|
Rwanda|Kigali,Huye|ec|h
Burundi|Bujumbura,Gitega|ec|
Nigeria|Lagos,Abuja,Ibadan,Enugu|ng|
Ghana|Accra,Kumasi|fw|
Senegal|Dakar,Saint-Louis|fw|
Gambia|Banjul,Serekunda|fw|
Guinea|Conakry,Kankan|fw|
Guinea-Bissau|Bissau,Bafatá|fw|
Sierra Leone|Freetown,Bo|fw|
Liberia|Monrovia,Gbarnga|fw|
Ivory Coast|Abidjan,Yamoussoukro|fw|
Mali|Bamako,Timbuktu|fw|
Burkina Faso|Ouagadougou,Bobo-Dioulasso|fw|
Niger|Niamey,Agadez|fw|
Togo|Lomé,Sokodé|fw|
Benin|Cotonou,Porto-Novo|fw|
Mauritania|Nouakchott,Nouadhibou|ar|
Cape Verde|Praia,Mindelo|cc|
Cameroon|Douala,Yaoundé|cc|
Chad|N'Djamena,Moundou|fw|
Central African Republic|Bangui,Bimbo|cc|
Gabon|Libreville,Port-Gentil|cc|
Equatorial Guinea|Malabo,Bata|cc|
Republic of the Congo|Brazzaville,Pointe-Noire|cc|
DR Congo|Kinshasa,Lubumbashi|cc|
São Tomé and Príncipe|São Tomé,Santo António|cc|
Angola|Luanda,Benguela|cc|
Zambia|Lusaka,Ndola|sa|
Malawi|Lilongwe,Blantyre|sa|h
Mozambique|Maputo,Beira|cc|
Zimbabwe|Harare,Bulawayo|sa|
Botswana|Gaborone,Francistown|sa|hD
Namibia|Windhoek,Swakopmund|sa|D
South Africa|Cape Town,Durban,Johannesburg|sa|h
Lesotho|Maseru,Teyateyaneng|sa|k
Eswatini|Mbabane,Manzini|sa|k
Madagascar|Antananarivo,Toamasina|ec|
Comoros|Moroni,Mutsamudu|ec|
Seychelles|Victoria,Anse Royale|ec|h
Mauritius|Port Louis,Curepipe|la|hu`;

const REGION: Record<string, Region> = { N: 'northern', T: 'temperate', M: 'mediterranean', D: 'desert' };

export const COUNTRIES: Country[] = DATA.split('\n').map((line) => {
  const [name, cities, pool, flags] = line.split('|');
  const [f, m, surnames, skins, region] = POOLS[pool].split('|');
  const words = (s: string) => s.split(' ').map((w) => w.replace('_', ' '));
  return {
    name, cities: cities.split(','), f: words(f), m: words(m), surnames: words(surnames), skins: [...skins].map(Number),
    region: REGION[[...flags].find((c) => REGION[c]) ?? ''] ?? (region as Region),
    freeHealth: flags.includes('h'), freeUniversity: flags.includes('u'), monarchy: flags.includes('k'),
  };
}).sort((a, b) => a.name.localeCompare(b.name));

const byName = new Map(COUNTRIES.map((c) => [c.name, c]));
export const countryOf = (name: string): Country => byName.get(name) ?? byName.get('United States')!;
