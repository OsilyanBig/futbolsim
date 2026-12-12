const texts:Record<string,[string,string][]>={
  terms:[["Hizmetin kullanımı","Futbolsim, kullanıcıların seçtikleri takımlar ile simülasyon çalıştırmasına ve tarayıcıda üretilen videoları kaydetmesine olanak tanır. Simülasyon sonuçları kurgu niteliğindedir."],["Hesap ve kullanım hakları","Hesabının erişim bilgilerini güvenli tut. Üyelik hakları ve haftalık yenileme zamanı panelinde gösterilir. Videoyu paylaşmadan önce kullandığın marka, logo ve görseller için gerekli hakları kontrol et."]],
  privacy:[["Hesap verileri","Hesap erişimi için e-posta ve kullanıcı kimliği işlenir. Kullanım haklarını takip etmek için kredi işlemleri, indirmeler, satın alma kayıtları ve simülasyon sonuçları saklanır."],["Video ve tercihler","Video dosyası tarayıcıda hazırlanır ve cihazına indirilir. Tema tercihi cihazında tutulur. Kimlik doğrulama için oturum çerezleri kullanılır."],["Başvurular","Verilerine erişme veya düzeltme talepleri için iletişim sayfasındaki kanalları kullanabilirsin."]],
  "refund-policy":[["Ödemelerin durumu","Ön izleme sürümünde canlı ödeme alımı kapalıdır. Test kayıtları gerçek satış olarak değerlendirilmez."],["Başvuru bilgileri","Bir işlemin incelenmesi için sipariş numaranı ve talebinin açıklamasını hazırla. Ödeme kartı bilgilerini paylaşma. Nihai iade ve cayma koşulları ticari yayından önce yayımlanacaktır."]]
};
export default function Legal({section}:{section:string}){
  if(section==="contact"){
    const email=process.env.NEXT_PUBLIC_SUPPORT_EMAIL;
    return <div className="card narrow"><h2>Destek</h2>{email&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)?<a className="text-link" href={"mailto:"+email}>{email}</a>:<p>Destek e-posta adresi ticari yayından önce burada duyurulacak.</p>}<p>Bir kayıt sorununu bildirirken kullandığın cihazı, tarayıcıyı ve hatanın hangi adımda oluştuğunu belirt.</p></div>;
  }
  return <article className="card narrow prose"><p className="note"><strong>Ön izleme taslağı.</strong> İşletme bilgileri ve nihai koşullar ticari yayın öncesinde hukuki incelemeden geçecektir.</p>{texts[section].map(([title,body])=><section key={title}><h2>{title}</h2><p>{body}</p></section>)}</article>
}

