export type GuideRangeRow = {
  test: string;
  normalRange: string;
  lowMeaning: string;
  highMeaning: string;
};

export type GuideFaq = {
  q: string;
  a: string;
};

export type LabGuide = {
  slug: string;
  title: string;
  shortTitle: string;
  eyebrow: string;
  metaDescription: string;
  keywords: string[];
  hinglishSummary: string;
  intro: string;
  ranges: GuideRangeRow[];
  urgentNote: string;
  doctorQuestions: string[];
  faqs: GuideFaq[];
  chatPrompt: string;
};

export const LAB_GUIDES: LabGuide[] = [
  {
    slug: "cbc-blood-report",
    title: "CBC Blood Report Kaise Samjhe - Haemoglobin, WBC & Platelets Normal Range",
    shortTitle: "CBC Blood Report Guide",
    eyebrow: "Complete Blood Count",
    metaDescription:
      "Understand your CBC blood test report in plain Hinglish & English. Check normal ranges for Haemoglobin, WBC, and Platelets (lakh/cumm), what low or high means, and when to see a doctor.",
    keywords: [
      "cbc report kaise samjhe",
      "cbc blood test normal range in hindi",
      "haemoglobin low meaning hinglish",
      "platelets normal range lakh",
    ],
    hinglishSummary:
      "CBC (Complete Blood Count) aapke khoon ke 3 mukhya hisson ko check karta hai: Red cells / Haemoglobin (oxygen le jaane ke liye), WBC (infection se ladne ke liye), aur Platelets (bleeding rokne ke liye).",
    intro:
      "A Complete Blood Count (CBC) is India's most common blood test, ordered for fever, fatigue, weakness, or routine annual checkups. Always compare your numbers with the exact reference range printed on your own lab report.",
    ranges: [
      {
        test: "Haemoglobin (Hb)",
        normalRange: "Women: 12.0 – 15.5 g/dL · Men: 13.0 – 17.0 g/dL",
        lowMeaning: "Kam Hb aksar iron, Vitamin B12 ya nutrition ki kami (anaemia) ki taraf ishara karta hai, jisse thakan ya kamzori ho sakti hai.",
        highMeaning: "Zyada Hb dehydration, smoking, ya high altitude par rehne se ho sakta hai; doctor confirm karte hain.",
      },
      {
        test: "Total WBC Count (TLC)",
        normalRange: "4,000 – 11,000 /µL (cumm)",
        lowMeaning: "Low WBC viral infections (jaise dengue/viral fever) ya kuch medicines ke asar se ho sakta hai.",
        highMeaning: "High WBC aksar kisi bacterial infection, inflammation, ya physical stress ka sanket hota hai.",
      },
      {
        test: "Platelet Count",
        normalRange: "1.50 – 4.10 lakh /µL (1,50,000 – 4,10,000)",
        lowMeaning: "Platelets kam hona viral fever ya dengue mein aam hai; 50,000 (0.5 lakh) se kam hone par turant doctor ko dikhana zaroori hai.",
        highMeaning: "Mildly high platelets iron deficiency ya infection recovery ke dauran dikh sakte hain.",
      },
    ],
    urgentNote:
      "Agar Haemoglobin 7 g/dL se kam ho, Platelets 50,000/µL (0.5 lakh) se neeche hon, ya tez bukhar ke saath bleeding/chakkar ho, toh turant hospital jayein ya 112 call karein.",
    doctorQuestions: [
      "Mera low haemoglobin iron ki kami se hai ya mujhe Ferritin aur Vitamin B12 test karwana chahiye?",
      "Kya mujhe yeh CBC test kuch din ya hafte baad repeat karwana chahiye?",
      "Mere symptoms ko dekhte hue kya kisi aur test ki zaroorat hai?",
    ],
    faqs: [
      {
        q: "Haemoglobin 10.8 g/dL normal hai ya kam?",
        a: "Adult mahilaon mein typical range 12.0–15.5 g/dL aur purushon mein 13.0–17.0 g/dL hoti hai, isliye 10.8 g/dL mildly low mana jata hai. Aksar yeh iron ya B12 ki kami se hota hai, doctor se sahi kaaran aur diet/supplement poochhein.",
      },
      {
        q: "Indian lab report mein Platelets 1.8 lakh ka kya matlab hai?",
        a: "1.8 lakh/cumm ka matlab 1,80,000 platelets per microlitre hota hai, jo aam taur par normal range (1.5 – 4.1 lakh) ke andar hai.",
      },
      {
        q: "Kya main apne CBC report ka photo upload karke Hinglish mein samajh sakta hoon?",
        a: "Haan! ClarioAI par apne CBC report ka PDF ya phone photo upload karein aur 5 second mein Hinglish, हिंदी, ya English mein free breakdown paayein.",
      },
    ],
    chatPrompt: "Please explain how to read a CBC blood report (Haemoglobin, WBC, Platelets) in simple Hinglish.",
  },
  {
    slug: "diabetes-hba1c-sugar",
    title: "HbA1c & Fasting Sugar Report Kaise Samjhe - Normal, Prediabetes & Diabetes Range",
    shortTitle: "Diabetes, HbA1c & Sugar Guide",
    eyebrow: "Blood Sugar & HbA1c",
    metaDescription:
      "Understand Fasting Blood Glucose, PPBS, and HbA1c reports in simple Hinglish & English. Learn what HbA1c 6.1% or fasting sugar 118 mg/dL means and what to ask your doctor.",
    keywords: [
      "hba1c normal range in hindi",
      "fasting sugar 118 normal or high",
      "sugar report kaise samjhe",
      "hba1c 6.1 meaning in hindi",
    ],
    hinglishSummary:
      "Fasting sugar sirf us subah ka khaali pet sugar dikhata hai, jabki HbA1c aapke pichle 2–3 mahine ka average blood sugar batata hai, isliye doctors dono ko saath dekhte hain.",
    intro:
      "Blood sugar reports in India usually include Fasting Blood Glucose (FBS), Post-Prandial Blood Sugar (PPBS, 2 hours after eating), and HbA1c. One slightly high reading does not automatically diagnose diabetes, only a doctor can confirm.",
    ranges: [
      {
        test: "Fasting Blood Glucose (FBS)",
        normalRange: "70 – 99 mg/dL (100–125 borderline/prediabetes)",
        lowMeaning: "70 mg/dL se kam sugar (hypoglycaemia) se paseena, kamzori ya chakkar aa sakta hai, 55 se kam urgent hota hai.",
        highMeaning: "100–125 mg/dL borderline (prediabetes) range mein aata hai; 126 mg/dL ya upar hone par doctor confirm karte hain.",
      },
      {
        test: "HbA1c (3-Month Average)",
        normalRange: "Below 5.7% (5.7–6.4% prediabetes · ≥6.5% diabetes range)",
        lowMeaning: "Low HbA1c aam taur par normal hota hai, par anaemia mein reading thodi skewed ho sakti hai.",
        highMeaning: "5.7%–6.4% prediabetes ki taraf ishara karta hai jahan diet aur walk se bahut fark padta hai; 6.5%+ par doctor treatment plan banate hain.",
      },
      {
        test: "Post-Meal Sugar (PPBS)",
        normalRange: "Below 140 mg/dL (2 hours after meal)",
        lowMeaning: "Meal ke baad bahut low sugar hone par apni diabetes medicine doctor se review karwayein.",
        highMeaning: "140–199 mg/dL borderline aur 200+ mg/dL high mana jata hai.",
      },
    ],
    urgentNote:
      "Agar blood sugar 55 mg/dL se kam ho ya 400 mg/dL se zyada ho (ya ulti, tez pyaas, behoshi ho), toh turant emergency care lein ya 112 call karein.",
    doctorQuestions: [
      "Mere HbA1c aur fasting sugar ko dekhte hue kya diet aur exercise se control possible hai?",
      "Mujhe HbA1c kitne mahine baad repeat karwana chahiye?",
      "Kya mujhe kidney (Creatinine/Urine microalbumin) aur lipid profile bhi check karwani chahiye?",
    ],
    faqs: [
      {
        q: "Fasting sugar 118 mg/dL normal hai ya high?",
        a: "Fasting sugar 118 mg/dL normal range (70–99 mg/dL) se thoda upar hai aur borderline / prediabetes zone (100–125 mg/dL) mein aata hai. Doctor aksar iske saath HbA1c test check karte hain.",
      },
      {
        q: "HbA1c 6.1% ka kya matlab hota hai?",
        a: "HbA1c 6.1% prediabetes range (5.7% – 6.4%) mein aata hai. Yeh ek early warning signal hai ki lifestyle, khane-peene aur regular walk par dhyan dene ka sahi waqt hai.",
      },
      {
        q: "Kya ClarioAI mere purane aur naye HbA1c ka trend dikha sakta hai?",
        a: "Haan! ClarioAI par jab aap apni alag-alag mahino ki reports upload karte hain, toh Overview page par automatic HbA1c aur Fasting Sugar trend graph ban jata hai.",
      },
    ],
    chatPrompt: "Explain Fasting Blood Sugar, PPBS, and HbA1c ranges in simple Hinglish.",
  },
  {
    slug: "thyroid-tsh-report",
    title: "Thyroid Report (TSH, T3, T4) Kaise Dekhe - High & Low TSH Meaning in Hinglish",
    shortTitle: "Thyroid (TSH, T3, T4) Guide",
    eyebrow: "Thyroid Function Test",
    metaDescription:
      "Confused by high or low TSH in your thyroid report? Understand TSH, Free T3, and Free T4 ranges in plain Hinglish & English with questions to ask your doctor.",
    keywords: [
      "thyroid report kaise dekhe",
      "tsh high meaning in hindi",
      "tsh normal range female india",
      "thyroid report kaise samjhe hinglish",
    ],
    hinglishSummary:
      "Thyroid report thoda ulta lagta hai: jab TSH HIGH hota hai, iska matlab aksar thyroid gland slow kaam kar raha hai (hypothyroidism), aur jab TSH LOW hota hai, toh thyroid overactive ho sakta hai.",
    intro:
      "A Thyroid Profile (TFT) measures TSH, T3, and T4, hormones that control energy, weight, mood, periods, and heart rate. Pregnancy and age can change target TSH ranges, so always review with your doctor.",
    ranges: [
      {
        test: "TSH (Ultra-sensitive)",
        normalRange: "0.4 – 4.5 µIU/mL (pregnancy targets are stricter)",
        lowMeaning: "Low TSH overactive thyroid (hyperthyroidism) ya thyroid tablet ka dose zyada hone ka ishara ho sakta hai.",
        highMeaning: "High TSH aksar underactive thyroid (hypothyroidism) dikhata hai, jisse thakan, weight gain ya baal jhadna ho sakta hai.",
      },
      {
        test: "Free T4 (FT4)",
        normalRange: "0.8 – 1.8 ng/dL (lab-dependent)",
        lowMeaning: "High TSH ke saath low Free T4 overt hypothyroidism ki taraf ishara karta hai.",
        highMeaning: "Low TSH ke saath high Free T4 overactive thyroid dikha sakta hai.",
      },
      {
        test: "Free T3 (FT3)",
        normalRange: "2.3 – 4.2 pg/mL (lab-dependent)",
        lowMeaning: "Low T3 thyroid slowing ya kisi recent badi bimari ke baad dikh sakta hai.",
        highMeaning: "High T3 aksar overactive thyroid mein dekha jata hai.",
      },
    ],
    urgentNote:
      "Apne aap thyroid medicine shuru, band, ya dose change bilkul na karein. Tez dhadkan (palpitations), seene mein dard, ya severe chakkar ho toh turant doctor se milein.",
    doctorQuestions: [
      "Mera TSH mildly high hai, kya mujhe 6–8 hafte baad repeat test ya Anti-TPO test karwana chahiye?",
      "Agar medicine ki zaroorat hai, toh ise subah khaali pet kaise lena chahiye?",
      "Kya mere thyroid ke saath Vitamin D, B12 aur Haemoglobin bhi check karna chahiye?",
    ],
    faqs: [
      {
        q: "TSH 8 ya 9 aane par kya thyroid zyada ho gaya hai?",
        a: "Ulta hota hai, TSH brain se aane wala signal hai. Jab thyroid gland kam hormone banata hai (hypothyroidism), toh brain zyada TSH bhejta hai. Sirf doctor hi confirm karte hain ki dawai chahiye ya nahi.",
      },
      {
        q: "Kya thyroid test ke liye fasting zaroori hai?",
        a: "Aam taur par subah bina kuch khaye test karwana consistent readings deta hai, lekin apni lab aur doctor ki salah follow karein.",
      },
    ],
    chatPrompt: "Explain what high TSH and low TSH mean in a Thyroid report in simple Hinglish.",
  },
  {
    slug: "liver-lft-report",
    title: "LFT Report Kaise Samjhe - Bilirubin, SGOT (AST) & SGPT (ALT) High Meaning",
    shortTitle: "Liver Function Test (LFT) Guide",
    eyebrow: "Liver Health",
    metaDescription:
      "Understand your Liver Function Test (LFT) report in simple Hinglish & English. Learn what high Total Bilirubin, SGOT (AST), SGPT (ALT), and ALP mean.",
    keywords: [
      "lft report kaise samjhe",
      "sgot sgpt high meaning in hindi",
      "bilirubin high meaning hinglish",
      "liver function test normal range india",
    ],
    hinglishSummary:
      "LFT report mein Bilirubin (peeliya/jaundice indicator) aur liver enzymes SGOT (AST) / SGPT (ALT) check kiye jate hain. High enzymes fatty liver, viral infection, alcohol, ya kisi medicine ke asar se badh sakte hain.",
    intro:
      "A Liver Function Test (LFT) checks how well your liver is processing bile and proteins, and whether liver cells are irritated or inflamed.",
    ranges: [
      {
        test: "Total Bilirubin",
        normalRange: "0.2 – 1.2 mg/dL",
        lowMeaning: "Low bilirubin aam taur par chinta ki baat nahi hoti.",
        highMeaning: "High bilirubin jaundice (peeliya), liver inflammation, ya bile duct blockage ka sanket ho sakta hai.",
      },
      {
        test: "SGPT (ALT)",
        normalRange: "0 – 41 U/L (slightly lower in women)",
        lowMeaning: "Low SGPT normal mana jata hai.",
        highMeaning: "SGPT liver-specific enzyme hai; iska badhna fatty liver, viral hepatitis, ya medicine/alcohol irritation dikha sakta hai.",
      },
      {
        test: "SGOT (AST)",
        normalRange: "0 – 40 U/L",
        lowMeaning: "Low SGOT normal hai.",
        highMeaning: "High SGOT liver irritation ke alawa kabhi-kabhi heavy muscle workout ke baad bhi badh sakta hai.",
      },
      {
        test: "Alkaline Phosphatase (ALP)",
        normalRange: "40 – 129 U/L",
        lowMeaning: "Mildly low ALP aksar normal hota hai.",
        highMeaning: "High ALP bile duct, gallbladder, ya bone turnover se juda ho sakta hai.",
      },
    ],
    urgentNote:
      "Agar aankhein/skin peeli pad rahi hon, Total Bilirubin 10 mg/dL se upar ho, lagatar ulti, tez pet dard ya confusion ho, toh turant hospital jayein ya 112 call karein.",
    doctorQuestions: [
      "Mere SGOT/SGPT badhne ka sabse likely kaaran kya hai, fatty liver, infection, ya koi dawai?",
      "Kya mujhe abdomen ultrasound ya hepatitis test karwana chahiye?",
      "Liver ko protect karne ke liye kaunsi painkillers ya foods avoid karne chahiye?",
    ],
    faqs: [
      {
        q: "SGOT aur SGPT dono high aane ka kya matlab hai?",
        a: "Dono liver cells ke andar paye jaane wale enzymes hain. Jab liver cells par stress ya sujan hoti hai (jaise fatty liver, viral infection, ya kuch medicines se), yeh khoon mein badh jate hain.",
      },
      {
        q: "Kya mild fatty liver mein SGPT 60–80 aa sakta hai?",
        a: "Haan, mild se moderate SGPT elevation India mein aksar fatty liver se juda dekha jata hai, par doctor dusre kaaran bhi rule out karte hain.",
      },
    ],
    chatPrompt: "Explain LFT report values (Bilirubin, SGOT, SGPT, ALP) in simple Hinglish.",
  },
  {
    slug: "vitamin-d-b12-deficiency",
    title: "Vitamin D & Vitamin B12 Normal Range - Low Levels Meaning in Hinglish",
    shortTitle: "Vitamin D & B12 Guide",
    eyebrow: "Vitamins & Energy",
    metaDescription:
      "Check Vitamin D (25-OH) and Vitamin B12 normal ranges in India. Understand what Vitamin D 14 ng/mL or low B12 means in plain Hinglish & English.",
    keywords: [
      "vitamin d normal range in hindi",
      "vitamin d 14 ng ml meaning",
      "vitamin b12 low symptoms hinglish",
      "vitamin test report kaise samjhe",
    ],
    hinglishSummary:
      "India mein dhoop hone ke bawajood Vitamin D aur vegetarian diet mein Vitamin B12 ki kami bahut common hai, jisse thakan, kamar/ghutno mein dard, ya haath-pair mein jhunjhunahat ho sakti hai.",
    intro:
      "Vitamin D and Vitamin B12 deficiencies are among the most common findings in Indian blood reports, often discovered during routine health checkups for fatigue, body ache, or hair fall.",
    ranges: [
      {
        test: "Vitamin D (25-OH)",
        normalRange: "30 – 100 ng/mL (<20 deficient · 20–29 insufficient)",
        lowMeaning: "20 ng/mL se kam Vitamin D deficiency dikhata hai, jo haddiyon ki kamzori, body ache aur low immunity se juda ho sakta hai.",
        highMeaning: "100 ng/mL se upar Vitamin D excess (toxicity) dikha sakta hai, bina doctor ke high-dose sachets lagatar na lein.",
      },
      {
        test: "Vitamin B12",
        normalRange: "211 – 911 pg/mL (lab-dependent)",
        lowMeaning: "Low B12 se thakan, kamzori, yaad-dasht mein kami, aur haath-pair mein jhunjhunahat (tingling) ho sakti hai.",
        highMeaning: "High B12 aksar recent B12 injections ya multivitamin supplements ke baad dikhta hai.",
      },
    ],
    urgentNote:
      "High-dose Vitamin D (60,000 IU) ya B12 injections kabhi bhi bina doctor ke dose aur duration confirm kiye lagatar na lein.",
    doctorQuestions: [
      "Mere Vitamin D/B12 level ko normal laane mein kitne hafte lagenge aur sahi dose kya rahega?",
      "Kya mujhe tablet leni chahiye ya injection ki zaroorat hai?",
      "Repeat test kitne mahine baad karwana chahiye?",
    ],
    faqs: [
      {
        q: "Vitamin D 14 ng/mL kitna kam hai?",
        a: "Typical lab range 30–100 ng/mL hoti hai aur 20 ng/mL se neeche deficiency mani jati hai. Isliye 14 ng/mL kaafi kam hai, doctor se sahi duration aur dose poochhkar improve kiya ja sakta hai.",
      },
      {
        q: "Vitamin B12 kam kyun hota hai?",
        a: "Vegetarian diet, pet ki acidity ki lambe samay tak dawai (jaise PPIs), ya absorption issues ki wajah se B12 aksar kam ho jata hai.",
      },
    ],
    chatPrompt: "Explain low Vitamin D and Vitamin B12 blood test results in simple Hinglish.",
  },
  {
    slug: "dengue-platelets-ns1",
    title: "Dengue NS1 & Platelet Count Guide - Warning Signs & When to Go to Hospital",
    shortTitle: "Dengue & Platelets Guide",
    eyebrow: "Urgent Fever Guide",
    metaDescription:
      "Understand Dengue NS1 Antigen, IgM, PCV (Hematocrit), and Platelet counts in lakhs/cumm. Know red-flag dengue symptoms and when urgent hospital care is needed in India.",
    keywords: [
      "dengue ns1 reactive meaning in hindi",
      "dengue platelet count dangerous level",
      "platelets 0.5 lakh meaning",
      "dengue report kaise samjhe",
    ],
    hinglishSummary:
      "Dengue mein sirf Platelet count nahi balki PCV (Hematocrit) aur warning symptoms par bhi nazar rakhni hoti hai. Agar Dengue positive hai aur platelets 1 lakh se neeche gir rahe hain, toh doctor ki regular monitoring zaroori hai.",
    intro:
      "During monsoon and post-monsoon seasons in India, dengue lab reports combine Dengue NS1/IgM serology with daily CBC tracking (platelets, WBC, and PCV).",
    ranges: [
      {
        test: "Dengue NS1 Antigen",
        normalRange: "Non-Reactive / Negative",
        lowMeaning: "Non-Reactive ka matlab NS1 antigen detect nahi hua (lekin fever ke day 5 ke baad IgM test zyada helpful hota hai).",
        highMeaning: "Reactive/Positive early dengue infection ki taraf ishara karta hai, doctor se turant milkar hydration aur monitoring plan banayein.",
      },
      {
        test: "Platelet Count",
        normalRange: "1.50 – 4.10 lakh /cumm",
        lowMeaning: "1 lakh se neeche close monitoring zaroori hai; 50,000 (0.5 lakh) se kam hone par bleeding risk badh jata hai aur urgent hospital evaluation chahiye.",
        highMeaning: "Recovery phase mein platelets wapas normal badh jate hain.",
      },
      {
        test: "PCV (Hematocrit)",
        normalRange: "Women: 36–46% · Men: 40–50%",
        lowMeaning: "Low PCV anaemia dikha sakta hai.",
        highMeaning: "Dengue mein achanak badhta hua PCV (fluid leakage / dehydration) ek important warning sign hai.",
      },
    ],
    urgentNote:
      "WARNING SIGNS: Tez pet dard, lagatar ulti, masudon ya naak se khoon, bahut zyada kamzori/neend aana, ya platelets 50,000 se kam - DER NA KAREIN, turant hospital jayein ya 112 call karein.",
    doctorQuestions: [
      "Mujhe har kitne ghante ya din mein CBC aur platelet count repeat karwana chahiye?",
      "Ghar par hydration (ORS/fluids) kitni rakhni hai aur kaunse painkillers bilkul avoid karne hain?",
      "Kis platelet level ya symptom par mujhe turant hospital aana chahiye?",
    ],
    faqs: [
      {
        q: "Dengue mein kitne platelets khatarnak hote hain?",
        a: "Platelets 1 lakh se neeche aane par doctor regular monitoring karte hain, aur 50,000/µL (0.5 lakh) se kam hone par urgent hospital evaluation zaroori hoti hai, lekin warning symptoms (pet dard, ulti, bleeding) kisi bhi platelet count par urgent hote hain.",
      },
      {
        q: "Dengue fever mein kaunsi dawai avoid karni chahiye?",
        a: "Kabhi bhi bina doctor ke painkillers (jaise Ibuprofen, Aspirin, Combiflam, ya Diclofenac) na lein kyunki inse bleeding risk badh sakta hai. Hamesha doctor se confirm karein.",
      },
    ],
    chatPrompt: "Explain Dengue NS1, PCV, and low platelet count warning signs in simple Hinglish.",
  },
  {
    slug: "ultrasound-fatty-liver-gallstone",
    title: "Ultrasound (USG) Abdomen Report Meaning - Grade 1/2 Fatty Liver & Gallstones",
    shortTitle: "Ultrasound (USG) Report Guide",
    eyebrow: "Written Radiology Report",
    metaDescription:
      "Translate confusing Ultrasound (USG) Whole Abdomen words like hepatic steatosis, increased echogenicity, Grade II fatty liver, and cholelithiasis into plain Hinglish & English.",
    keywords: [
      "ultrasound report meaning in hindi",
      "grade 2 fatty liver meaning in hindi",
      "cholelithiasis meaning in hindi",
      "hepatic steatosis meaning hinglish",
    ],
    hinglishSummary:
      "Written ultrasound reports mein bhari English/Latin medical shabd hote hain, jaise 'hepatic steatosis' ka seedha matlab fatty liver aur 'cholelithiasis' ka matlab pitte ki pathri (gallstone) hota hai.",
    intro:
      "While ClarioAI never reads raw scan pictures, you can upload your written Ultrasound (USG), CT, or MRI report PDF/photo to translate confusing radiology terms into calm, everyday Hinglish or English.",
    ranges: [
      {
        test: "Increased Echogenicity / Hepatic Steatosis",
        normalRange: "Normal liver echotexture",
        lowMeaning: "N/A",
        highMeaning: "Iska seedha matlab 'Fatty Liver' (liver mein extra fat jama hona) hota hai. Grade I mild aur Grade II moderate hota hai, aksar weight, diet aur sugar control se improve hota hai.",
      },
      {
        test: "Hepatomegaly",
        normalRange: "Liver size ~12 – 15 cm",
        lowMeaning: "N/A",
        highMeaning: "Liver ka size normal se thoda bada dikhna (aksar fatty liver ya infection ke saath likha hota hai).",
      },
      {
        test: "Cholelithiasis (without acute cholecystitis)",
        normalRange: "Gallbladder clear, no calculus",
        lowMeaning: "N/A",
        highMeaning: "Pitte ki thaili (gallbladder) mein pathri (stone) dikhna. 'Without acute cholecystitis' ek acchi baat hai, iska matlab abhi sujan/infection ke signs nahi dikhe.",
      },
    ],
    urgentNote:
      "Agar pet ke upari daayein hisse mein tez dard, bukhar, lagatar ulti, ya peeliya ho, toh turant doctor/hospital jayein. Hamesha apni scan films aur written report doctor ko dikhayein.",
    doctorQuestions: [
      "Mere Grade I/II fatty liver ke liye kya LFT aur HbA1c/lipid tests karwane chahiye?",
      "Kya yeh gallstone bina symptoms ke sirf monitor kiya ja sakta hai ya treatment chahiye?",
      "Mujhe repeat ultrasound kitne mahine baad karwana chahiye?",
    ],
    faqs: [
      {
        q: "Ultrasound mein 'Grade II Fatty Liver' likha hai, kya yeh serious hai?",
        a: "Grade II moderate fatty liver dikhata hai. Yeh India mein bahut common hai aur early stage par lifestyle, diet, exercise aur sugar/cholesterol control se reversible ho sakta hai, apne doctor se LFT aur action plan discuss karein.",
      },
      {
        q: "Kya ClarioAI written MRI, CT aur Ultrasound reports samjha sakta hai?",
        a: "Haan! Written radiology report ka PDF ya photo upload karein, ClarioAI har medical term ko aasaan Hinglish, हिंदी ya English mein translate kar dega (raw scan images hamesha radiologist/doctor dekhte hain).",
      },
    ],
    chatPrompt: "Translate common Ultrasound Abdomen terms like Grade II hepatic steatosis, hepatomegaly, and cholelithiasis into plain Hinglish.",
  },
  {
    slug: "urine-culture-widal-report",
    title: "Urine Routine, Culture & Widal Test (1:80 / 1:160) Report Kaise Samjhe",
    shortTitle: "Urine Culture & Widal Guide",
    eyebrow: "Microbiology & Serology",
    metaDescription:
      "Understand Urine Pus Cells, E. coli Urine Culture, Sensitive/Resistant antibiotic charts, and Widal 1:80 / 1:160 titres in plain Hinglish & English.",
    keywords: [
      "urine culture report kaise samjhe",
      "widal test 1 160 positive meaning in hindi",
      "urine pus cells high meaning hinglish",
      "antibiotic sensitivity report explained",
    ],
    hinglishSummary:
      "Urine culture report batati hai ki urine mein kaunsa bacteria (jaise E. coli) mila aur uspe kaunsi antibiotic kaam karegi (SENSITIVE) ya nahi (RESISTANT). Kabhi bhi khud se antibiotic shuru na karein, doctor yeh list dekh kar safe dawai chunte hain.",
    intro:
      "Microbiology and serology reports look different from standard blood tests because they show titres (like 1:80, 1:160), pus cells, organism names, and antibiotic sensitivity tables.",
    ranges: [
      {
        test: "Urine Pus Cells (WBCs)",
        normalRange: "0 – 5 /hpf",
        lowMeaning: "0–5 /hpf normal mana jata hai.",
        highMeaning: "Zyada pus cells (jaise 15–20 /hpf) urinary tract irritation ya UTI (urine infection) ki taraf ishara karte hain.",
      },
      {
        test: "Urine Culture & Colony Count",
        normalRange: "No significant growth",
        lowMeaning: "No growth ka matlab koi significant bacterial infection nahi mila.",
        highMeaning: "> 10^5 CFU/mL (jaise E. coli) significant bacterial growth dikhata hai. Doctor sensitivity table ke hisaab se antibiotic choose karte hain.",
      },
      {
        test: "Widal Test (S. Typhi O & H)",
        normalRange: "Usually < 1:80 (varies by region in India)",
        lowMeaning: "Low titres aam taur par negative mane jate hain.",
        highMeaning: "1:160 ya rising titre typhoid ki taraf ishara kar sakta hai, par India mein single Widal test akela confirm nahi karta, doctor symptoms aur blood culture bhi dekhte hain.",
      },
    ],
    urgentNote:
      "Antibiotic sensitivity list mein 'SENSITIVE' dekh kar kabhi khud medical store se antibiotic na kharidein. Tez bukhar, kamar mein dard, ya thand lagkar kapkapi ho toh jaldi doctor se milein.",
    doctorQuestions: [
      "Sensitivity report ke hisaab se mere liye sabse safe antibiotic aur kitne din ka course rahega?",
      "Kya sirf Widal test kaafi hai ya mujhe typhoid ke liye koi aur test karwana chahiye?",
      "Infection theek hone ke baad kya repeat urine test zaroori hai?",
    ],
    faqs: [
      {
        q: "Urine culture mein 'SENSITIVE' aur 'RESISTANT' ka kya matlab hai?",
        a: "SENSITIVE ka matlab lab mein us antibiotic ne bacteria ko roka, aur RESISTANT ka matlab woh antibiotic is bacteria par asar nahi karegi. Doctor aapki age, allergy aur kidney health dekh kar sensitive list mein se sahi dawai chunte hain.",
      },
      {
        q: "Kya Widal 1:80 hone ka matlab typhoid confirm hai?",
        a: "Nahi! India mein kai healthy logon mein baseline Widal titre 1:80 tak aa sakta hai. Sirf doctor aapke bukhar ke din aur clinical symptoms ke saath ise interpret karte hain.",
      },
    ],
    chatPrompt: "Explain Urine Culture (Pus cells, Sensitive/Resistant) and Widal 1:80 / 1:160 in plain Hinglish.",
  },
];

export function getLabGuideBySlug(slug: string): LabGuide | null {
  return LAB_GUIDES.find((g) => g.slug === slug) ?? null;
}
