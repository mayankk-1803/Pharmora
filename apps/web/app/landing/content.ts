import { Hospital, Store } from "lucide-react";
export const questions = (hi: boolean) =>
  hi
    ? [
        [
          "Pharmora क्या है?",
          "Pharmora फ़ार्मेसी की वेबसाइट, इन्वेंटरी और व्यावसायिक रिकॉर्ड एक ही जगह संभालने में मदद करता है।",
        ],
        [
          "Pharmora का उपयोग कौन कर सकता है?",
          "रिटेल और अस्पताल की फ़ार्मेसियों के मालिक और अधिकृत सदस्य इसका उपयोग कर सकते हैं। प्रकाशित वेबसाइट देखने के लिए खाते की ज़रूरत नहीं है।",
        ],
        [
          "मैं अपनी फ़ार्मेसी की वेबसाइट कैसे बनाऊँ?",
          "खाता बनाएँ, ईमेल की पुष्टि करें और सेटअप में पता, संपर्क, समय और वेबसाइट का पता भरें। ड्राफ़्ट देखकर प्रकाशन की पुष्टि करें।",
        ],
        [
          "क्या मैं अपनी वेबसाइट बदल सकता हूँ?",
          "Website Studio में चार थीम में से चुनें। रंग, फ़ॉन्ट, लोगो, तस्वीरें और अनुभागों का क्रम बदलकर पूर्वावलोकन देखें।",
        ],
        [
          "क्या Excel या स्कैन किए दस्तावेज़ से स्टॉक आयात कर सकते हैं?",
          "हाँ। XLSX या CSV अपलोड करें या स्कैन किए PDF और तस्वीरों को OCR से पढ़ें। बदलाव लागू करने से पहले निकाली गई जानकारी जाँचें।",
        ],
        [
          "दवा की उपलब्धता कैसे अपडेट होती है?",
          "टीम स्टॉक में बदलाव दर्ज करती है या जाँची गई फ़ाइल आयात करती है। सार्वजनिक सूची में उपलब्धता और दर्ज अपडेट का समय दिखता है। जाने से पहले फ़ार्मेसी से पुष्टि करें।",
        ],
        [
          "क्या ग्राहक Pharmora से दवाएँ खरीद सकते हैं?",
          "नहीं। वेबसाइट केवल जानकारी देती है। इसमें ऑर्डर, भुगतान या डिलीवरी की सुविधा नहीं है।",
        ],
        [
          "क्या Pharmora हिन्दी और अंग्रेज़ी में उपलब्ध है?",
          "हाँ। भाषा विकल्प से हिन्दी और अंग्रेज़ी बदलें। फ़ार्मेसी के विवरण का हिन्दी संस्करण उपलब्ध होने पर दिखता है।",
        ],
        [
          "क्या मैं फ़ार्मेसी का QR कोड बना सकता हूँ?",
          "हाँ। प्रकाशन के बाद QR Studio में वेबसाइट से जुड़ा कोड बनाएँ और प्रिंट के लिए पोस्टर डाउनलोड करें।",
        ],
        [
          "क्या मैं मोबाइल से फ़ार्मेसी संभाल सकता हूँ?",
          "हाँ। मोबाइल ब्राउज़र में डैशबोर्ड खोलें। समर्थित ब्राउज़र से ऐप इंस्टॉल कर सकते हैं। ताज़ा जानकारी के लिए इंटरनेट चाहिए।",
        ],
        [
          "अनुपालन की तैयारी कैसे जाँची जाती है?",
          "आंतरिक जाँच में अधूरे रिकॉर्ड और ध्यान देने योग्य बिंदु दिखते हैं। इसका स्कोर सरकारी प्रमाणपत्र नहीं है।",
        ],
        [
          "मेरी फ़ार्मेसी की जानकारी कैसे सुरक्षित रखी जाती है?",
          "कार्यस्थल की पहुँच सदस्यता और भूमिका पर निर्भर है। सार्वजनिक सूची में स्टॉक की सटीक मात्रा, बैच और खरीद मूल्य नहीं दिखते। प्रकाशन से पहले सार्वजनिक विवरण जाँचें।",
        ],
        [
          "क्या Pharmora अस्पताल की फ़ार्मेसियों के लिए उपयुक्त है?",
          "हाँ। सेटअप में अस्पताल चुनें और प्रोफ़ाइल में अस्पताल, विभाग और इकाई का स्थान दर्ज करें।",
        ],
        [
          "क्या प्रकाशन के बाद वेबसाइट बदल सकते हैं?",
          "हाँ। Website Studio में ड्राफ़्ट बदलें, पूर्वावलोकन देखें और नया संस्करण प्रकाशित करें। स्टॉक अपडेट इन्वेंटरी से अलग से होते हैं।",
        ],
      ]
    : [
        [
          "What is Pharmora?",
          "Pharmora brings your pharmacy website, inventory and business records together in one workspace.",
        ],
        [
          "Who can use Pharmora?",
          "Retail and hospital pharmacy owners and authorized team members can use the workspace. Visitors can read published websites without an account.",
        ],
        [
          "How do I create my pharmacy website?",
          "Register, verify your email and complete setup with your location, contact details, hours and web address. Preview the draft and confirm publication when ready.",
        ],
        [
          "Can I customize my pharmacy website?",
          "Yes. Choose one of four themes in Website Studio, then adjust colours, fonts, logos, photos and section order. Preview the result at different screen sizes.",
        ],
        [
          "Can I import inventory from Excel or scanned documents?",
          "Yes. Upload an XLSX or CSV file, or use OCR to read scanned PDFs and images. Review the extracted rows before applying changes.",
        ],
        [
          "How is medicine availability updated?",
          "Your team records stock changes or applies a reviewed import. The directory shows availability for visible items and the last update when recorded. Visitors should confirm availability before travelling.",
        ],
        [
          "Can customers purchase medicines through Pharmora?",
          "No. Pharmora provides information only. It does not accept orders, take payments or arrange deliveries.",
        ],
        [
          "Does Pharmora support Hindi and English?",
          "Yes. Use the language control to switch between Hindi and English. Pharmacy descriptions appear in Hindi when the owner has supplied a translation.",
        ],
        [
          "Can I generate a QR code for my pharmacy?",
          "Yes. After publishing, use QR Studio to create a code linking to your website and download a printable poster.",
        ],
        [
          "Can I manage my pharmacy from my mobile phone?",
          "Yes. Open the dashboard in your mobile browser or install the web app on supported devices. Live updates require a connection.",
        ],
        [
          "How does compliance readiness work?",
          "An internal checklist flags records that need attention. Review the findings and track assessments over time. The score does not certify regulatory compliance.",
        ],
        [
          "Is my pharmacy information secure?",
          "Workspace access depends on active membership and role. The public directory excludes exact stock counts, batches and purchase prices. Review the information marked for public display before publishing.",
        ],
        [
          "Is Pharmora suitable for hospital pharmacies?",
          "Yes. Choose Hospital during setup and add your hospital, department and unit location to the pharmacy profile.",
        ],
        [
          "Can I update my website after publishing?",
          "Yes. Edit the draft in Website Studio, preview your changes and publish the new version. Stock changes are managed separately through inventory.",
        ],
      ];
export const types = [
  [
    Store,
    "Retail pharmacies",
    "Business profile",
    "Public medicine availability",
    "Registered pharmacist details",
    "Dedicated public website",
  ],
  [
    Hospital,
    "Hospital pharmacies",
    "Hospital pharmacy profile",
    "Inventory visibility",
    "Structured pharmacy records",
    "Drug licences",
  ],
] as const;
