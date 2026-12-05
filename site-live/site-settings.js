/* Everything the owner can change from the Studio's Settings page: storefront wording and photos,
   ordering rules, colours and fonts. One list of settings, shared by the storefront (which shows
   them), the Studio (which edits them) and the server (which checks them).

   Only values that differ from the originals are saved, so "Reset To Original" is simply removing a
   value. In wording a new line starts a new row; **bold**, *italic* and __underline__ mark words,
   which the Studio adds with its B, I and U buttons. */
(function (root) {
  const districts = ['Ariyalur','Chengalpattu','Chennai','Coimbatore','Cuddalore','Dharmapuri','Dindigul','Erode','Kallakurichi','Kancheepuram','Kanniyakumari','Karur','Krishnagiri','Madurai','Mayiladuthurai','Nagapattinam','Namakkal','Nilgiris','Perambalur','Pudukkottai','Ramanathapuram','Ranipet','Salem','Sivaganga','Tenkasi','Thanjavur','Theni','Thoothukudi','Tiruchirappalli','Tirunelveli','Tirupathur','Tiruppur','Tiruvallur','Tiruvannamalai','Tiruvarur','Vellore','Viluppuram','Virudhunagar'];
  const districtKey = name => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const deliveryDefaults = () => Object.fromEntries(districts.map(name => [districtKey(name), { available: true, chargeEnabled: name !== 'Madurai', fee: null }]));
  const categories = [
    ['brownies', 'Brownies', 'Fudgy centres. Happy hearts.'],
    ['cakes', 'Cakes', 'Make a little occasion of it.'],
    ['chocolates', 'Chocolates', 'Little luxuries, beautifully shared.'],
    ['cupcakes', 'Cupcakes', 'Small cakes. Big smiles.'],
    ['dream', 'Dream Cake', 'For your chocolate daydreams.'],
    ['cookies', 'Cookies', 'A sweet companion to your cup.']
  ];

  /* Recommended main colours. The owner can add up to seven named colours of their own beside these. */
  const palettes = {
    wine: { name: 'Wine', main: '#6c1e1f' },
    rose: { name: 'Rose Wine', main: '#7d2039' },
    cocoa: { name: 'Cocoa', main: '#4d2c1d' },
    plum: { name: 'Plum', main: '#5b2346' },
    forest: { name: 'Forest', main: '#2f4a36' },
    midnight: { name: 'Midnight', main: '#22304f' }
  };
  /* Recommended text colours, all dark enough to read on the cream background. */
  const tones = {
    chocolate: { name: 'Chocolate', main: '#382019' },
    espresso: { name: 'Espresso', main: '#27150f' },
    charcoal: { name: 'Charcoal', main: '#2b2b2b' },
    winedark: { name: 'Deep Wine', main: '#4a1415' },
    pine: { name: 'Pine', main: '#1f3327' },
    ink: { name: 'Ink Blue', main: '#1c2540' }
  };
  const maxSlots = 7;

  /* Fonts chosen to sit well with the site: similar width to the originals, so wording keeps its lines.
     `css` is the font stack; `load` is its Google Fonts family, absent for fonts already on every device. */
  const fonts = {
    'Georgia': { kind: 'Serif', css: 'Georgia, "Times New Roman", serif' },
    'Playfair Display': { kind: 'Serif', css: '"Playfair Display", Georgia, serif', load: 'Playfair+Display:ital,wght@0,400;0,600;0,700;1,400;1,600' },
    'Cormorant Garamond': { kind: 'Serif', css: '"Cormorant Garamond", Georgia, serif', load: 'Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500;1,600' },
    'Lora': { kind: 'Serif', css: 'Lora, Georgia, serif', load: 'Lora:ital,wght@0,400;0,600;0,700;1,400;1,600' },
    'EB Garamond': { kind: 'Serif', css: '"EB Garamond", Georgia, serif', load: 'EB+Garamond:ital,wght@0,400;0,600;0,700;1,400;1,600' },
    'DM Serif Display': { kind: 'Serif', css: '"DM Serif Display", Georgia, serif', load: 'DM+Serif+Display:ital@0;1' },
    'Marcellus': { kind: 'Serif', css: 'Marcellus, Georgia, serif', load: 'Marcellus' },
    'DM Sans': { kind: 'Sans', css: '"DM Sans", Arial, sans-serif' },
    'Jost': { kind: 'Sans', css: 'Jost, "DM Sans", Arial, sans-serif', load: 'Jost:ital,wght@0,400;0,500;0,700;1,400' },
    'Outfit': { kind: 'Sans', css: 'Outfit, "DM Sans", Arial, sans-serif', load: 'Outfit:wght@400;500;700' },
    'Nunito Sans': { kind: 'Sans', css: '"Nunito Sans", "DM Sans", Arial, sans-serif', load: 'Nunito+Sans:ital,wght@0,400;0,600;0,700;1,400' },
    'Karla': { kind: 'Sans', css: 'Karla, "DM Sans", Arial, sans-serif', load: 'Karla:ital,wght@0,400;0,500;0,700;1,400' },
    'Mulish': { kind: 'Sans', css: 'Mulish, "DM Sans", Arial, sans-serif', load: 'Mulish:ital,wght@0,400;0,600;0,700;1,400' },
    'Caveat': { kind: 'Handwritten', css: 'Caveat, Georgia, cursive', load: 'Caveat:wght@500;700' },
    'Dancing Script': { kind: 'Handwritten', css: '"Dancing Script", Georgia, cursive', load: 'Dancing+Script:wght@500;700' },
    'Kalam': { kind: 'Handwritten', css: 'Kalam, Georgia, cursive', load: 'Kalam:wght@400;700' }
  };

  /* tab, group, key, label, kind, original value, note, and for wording the part of the page it sits in
     (which is also what its font choice applies to). Kinds: text, area (several lines), rich (heading with
     rows and italics), list (one per line), image, bool, number, palette, tone, slots, colour, font. */
  const wording = [
    ['store', 'Top Of The Page', 'ribbon', 'Top Strip', 'text', 'A little box. A whole lot of happiness.', 'The thin band above the logo.', '.ribbon'],
    ['store', 'Top Of The Page', 'heroImage', 'Main Photo', 'image', '/assets/kezetuh-dessert-table.webp', 'A square photo works best, at least 1200 pixels wide.'],
    ['store', 'Top Of The Page', 'heroEyebrow', 'Small Heading', 'text', 'From the Kezetuh kitchen', '', '.hero .eyebrow'],
    ['store', 'Top Of The Page', 'heroTitle', 'Main Heading', 'rich', 'A little sweet.\nA lot of *love.*', 'A new line starts a new row.', '.hero h1'],
    ['store', 'Top Of The Page', 'heroText', 'Intro Text', 'area', 'Fudgy middles, buttery crumbs and\nall the things worth saving room for.', '', '.hero-copy > p'],
    ['store', 'Top Of The Page', 'heroButton', 'Button Text', 'text', 'Find your happy bite', '', '.hero .button.primary'],
    ['store', 'Top Of The Page', 'heroNote', 'Handwritten Note', 'text', 'Give in to the craving.', '', '.hero .handnote'],

    ['store', 'Running Banner', 'ticker', 'Banner Words', 'list', 'Brownie Bliss\nCake Cravings\nCookie Comfort\nChocolate Love', 'One phrase on each line.', '.ticker'],
    ['store', 'Running Banner', 'tickerBg', 'Banner Colour', 'colour', '#382019', ''],
    ['store', 'Running Banner', 'tickerText', 'Words Colour', 'colour', '#f5ebdd', ''],
    ['store', 'Running Banner', 'tickerStar', 'Star Colour', 'colour', '#d5b77b', ''],

    ['store', 'Menu Section', 'menuEyebrow', 'Small Heading', 'text', 'The good stuff', '', '#menu .section-heading .eyebrow'],
    ['store', 'Menu Section', 'menuTitle', 'Heading', 'rich', 'Follow your *cravings.*', '', '#menu .section-heading h2'],
    ['store', 'Menu Section', 'menuText', 'Side Text', 'area', 'Choose a treat. Take a closer look.\nMake a little box of joy.', '', '#menu .section-heading > p'],
    ...categories.flatMap(([id, name, subtitle]) => [
      ['store', 'Categories', 'cat_' + id + '_name', name + ' Name', 'text', name, ''],
      ['store', 'Categories', 'cat_' + id + '_subtitle', name + ' Line', 'text', subtitle, '']
    ]),

    ['store', 'Order Strip And Box', 'stripEyebrow', 'Strip Small Heading', 'text', 'Big days. Little cravings.', 'The band between the menu and the footer.', '.order-strip .eyebrow'],
    ['store', 'Order Strip And Box', 'stripTitle', 'Strip Heading', 'rich', 'Good things come\nin *bakery boxes.*', '', '.order-strip h2'],
    ['store', 'Order Strip And Box', 'stripButton', 'Strip Button', 'text', 'Put your box together', '', '.order-strip .button'],
    ['store', 'Floating Box Bar', 'barOne', 'Word For One Item', 'text', 'treat', 'Shown after the count, as in "1 treat".'],
    ['store', 'Floating Box Bar', 'barMany', 'Word For Several', 'text', 'treats', 'As in "3 treats".'],
    ['store', 'Floating Box Bar', 'barLabel', 'Button Text', 'text', 'View order →', 'The bar floats at the bottom of the page once something is in the box.', '#floating-box .fb-go'],
    ['store', 'Order Strip And Box', 'boxEyebrow', 'Box Small Heading', 'text', 'Your little collection of joy', 'Shown on the Your Box page.', '.order-page .section-heading .eyebrow'],
    ['store', 'Order Strip And Box', 'boxTitle', 'Box Heading', 'rich', 'Your box of *happiness.*', '', '.order-page .section-heading h1'],

    ['store', 'Contact Details', 'whatsapp', 'WhatsApp Number', 'phone', '918838627201', 'With the country code and no spaces, for example 919876543210. Orders are sent here.'],
    ['store', 'Contact Details', 'email', 'Email Address', 'email', 'kezetuh@gmail.com', 'Email orders are sent here.'],
    ['store', 'Contact Details', 'instagram', 'Instagram Name', 'handle', 'kezetuh', 'Without the @ sign.'],

    ['store', 'Footer', 'footerTag', 'Line Under Name', 'text', 'Home baked. Heart made.', '', 'footer .wordmark span'],
    ['store', 'Footer', 'footerLine', 'Footer Message', 'area', 'A little sweetness.\nA whole lot of love.', '', '.footer-main > p'],
    ['store', 'Footer', 'footerClosing', 'Closing Line', 'text', 'Made for your sweet moments.', '', '.footer-bottom'],

    ['offer', 'Festival Banner', 'offerOn', 'Show The Banner', 'bool', false, 'Shown at the top of the storefront, between the dates below.'],
    ['offer', 'Festival Banner', 'offerFrom', 'Starts', 'date', '', 'Leave empty to start straight away.'],
    ['offer', 'Festival Banner', 'offerTo', 'Ends', 'date', '', 'Leave empty to keep it up until you switch it off.'],
    ['offer', 'Festival Banner', 'offerImage', 'Own Picture', 'image', '', 'Used instead of the festival picture.'],
    ['offer', 'Festival Banner', 'offerEyebrow', 'Small Heading', 'text', 'Festival Offer', 'The short line above the title.', '.offer-eyebrow'],
    ['offer', 'Festival Banner', 'offerTitle', 'Title', 'rich', 'Festive Treats', 'A new line starts a new row.', '.offer-title'],
    ['offer', 'Festival Banner', 'offerMessage', 'Message', 'area', 'Celebrate with something sweet from our kitchen.', '', '.offer-message'],
    ['offer', 'Festival Banner', 'offerButton', 'Button', 'text', 'Shop The Offer', 'Takes the customer to the banner products.', '.offer-button'],
    ['offer', 'Discounts', 'offerPercent', 'Banner Discount (%)', 'number', 0, 'Taken off the banner products while the banner shows, unless a product has its own discount. 0 means none.'],
    ['offer', 'Discounts', 'badgeWord', 'Badge Wording', 'text', 'Off', 'Shown after the percentage on every discount badge, as in 20% Off.'],
    ['order', 'Taking Orders', 'closed', 'Pause Orders', 'bool', false, 'Customers can still browse the menu, but the order buttons are switched off.'],
    ['order', 'Taking Orders', 'closedMessage', 'Pause Message', 'area', 'We are not taking orders right now. Please check back soon.', 'Shown on the storefront while orders are paused.', '#paused-note'],
    ['order', 'Taking Orders', 'noticeDays', 'Notice (days)', 'number', 0, '0 allows today, 2 means the day after tomorrow.'],
    ['order', 'Taking Orders', 'minOrder', 'Minimum Order (₹)', 'number', 0, 'The smallest order total you accept. 0 means no minimum.'],
    ['order', 'Tamil Nadu Delivery', 'deliveryRates', 'District Delivery And Charges', 'delivery', deliveryDefaults(), 'Enable or pause delivery by district. Turn delivery charges on or off and enter the fee. Madurai starts free.'],
    ['order', 'Choices', 'toppings', 'Brownie Mix Flavours', 'list', 'Nuts\nFruit & Nuts\nPeanut Butter\nCaramel\nNutella\nLotus Biscoff\nOreo\nTriple Chocolate\nChoco Chip', 'One flavour on each line, for the Assorted Gift Box. A new flavour shows a plain brownie picture.'],
    ['order', 'Choices', 'mixBases', 'Brownie Mix Bases', 'list', 'Classic\nDark\nBlondie', 'One brownie on each line. Every piece of the Assorted Gift Box is baked on one of these; the first is the usual one.'],
    ['order', 'Nuts Prices', 'addinBrowniesNuts', 'Brownie With Nuts (₹ Extra Per 250g)', 'number', 0, 'Added to any brownie ordered with nuts, in pieces or as a slab. 0 means no extra charge.'],
    ['order', 'Nuts Prices', 'addinBrowniesFruit', 'Brownie With Fruit & Nuts (₹ Extra Per 250g)', 'number', 0, 'Added to any brownie ordered with fruit & nuts. 0 means no extra charge.'],
    ['order', 'Nuts Prices', 'addinChocolatesNuts', 'Chocolate With Nuts (₹ Extra Per 100g)', 'number', 0, 'Added to milk, dark or white chocolate with nuts, as bars or slabs. 0 means no extra charge.'],
    ['order', 'Nuts Prices', 'addinChocolatesFruit', 'Chocolate With Fruit & Nuts (₹ Extra Per 100g)', 'number', 0, 'Added to milk, dark or white chocolate with fruit & nuts. 0 means no extra charge.'],
    ['order', 'Choices', 'fruits', 'Fruit Cake Flavours', 'list', 'Cherry\nBlueberry\nGreen apple\nKiwi\nPineapple\nStrawberry\nGrapes\nLychee', 'One fruit on each line. A new fruit uses the cake\'s own photo.'],

    ['look', 'Brand', 'bakeryName', 'Bakery Name', 'text', 'Kezetuh', 'Shown in the storefront header and footer and in the Studio.', 'header .wordmark, footer .wordmark'],
    ['look', 'Brand', 'brandTag', 'Line Under Name', 'text', 'Home Bakes', 'The small line under the name in the storefront header.', 'header .wordmark span'],
    ['look', 'Brand', 'logo', 'Logo', 'image', '/assets/brand/logo-stamp.webp', 'A round or square logo. Shown in the storefront footer.'],
    ['look', 'Brand', 'shareImage', 'Link Preview Photo', 'image', '/assets/brand/share.jpg', 'Shown when the site link is shared on WhatsApp or social media. A wide photo, about 1200 by 630 pixels.'],

    ['look', 'Main Colour', 'palette', 'Colour Theme', 'palette', 'wine', 'The colour of the top strip, buttons, headings accents and footer.'],
    ['look', 'Main Colour', 'themeSlots', 'Your Colours', 'slots', [], ''],
    ['look', 'Text Colour', 'tone', 'Text Colour', 'tone', 'chocolate', 'The colour of headings and wording. Keep it dark so it stays easy to read.'],
    ['look', 'Text Colour', 'toneSlots', 'Your Text Colours', 'slots', [], ''],

    /* The Studio's own look. It shares the owner's colour slots with the storefront but is chosen separately. */
    ['studio', 'Studio Colour', 'studioPalette', 'Colour Theme', 'palette', 'wine', 'The colour of the Studio sidebar, buttons and accents. Your own colours are added on the Look tab.'],
    ['studio', 'Studio Text', 'studioTone', 'Text Colour', 'tone', 'chocolate', 'The colour of wording in the Studio. Your own text colours are added on the Look tab.'],
    ['store', 'Product Panel', 'addButton', 'Add To Box Button', 'text', 'Add to your box', 'The button that puts the treat in the box.', '#add-main'],
    ['studio', 'Studio Wording', 'studioWords', 'Wording', 'words', {}, 'Change what any button, title, label, menu item or note in the Studio says. Text that comes from your records, such as a customer or product name, is changed where that record is edited.']
  ];
  /* Each kind of Studio text can have its own font, style and colour. */
  const studioParts = [
    ['studioTitle', 'Page Titles', 'h1'],
    ['studioHeading', 'Section Headings', '#main h2, #main h3, dialog h2, dialog h3'],
    ['studioMainButton', 'Main Buttons', 'button.primary, a.primary'],
    ['studioButton', 'Other Buttons', 'button.secondary, a.secondary, button.small:not(.active), .filters > button:not(.active)'],
    ['studioLabel', 'Labels', '#main label, dialog label, th'],
    ['studioNote', 'Notes', '.field-note, .hint, .muted, #main small'],
    ['studioMenu', 'Menu', '.sidebar nav a:not([aria-current="page"]), #nav-dialog nav a:not([aria-current="page"])'],
    ['studioText', 'Table And Card Text', '#main td, #main p:not(.field-note,.hint)']
  ];
  const studioFonts = [['font_studioHeadings', 'Headings', '--font-heading'], ['font_studioBody', 'Body Text', '--font-body'], ['font_studioFields', 'Boxes And Dropdowns', '--font-field']];
  /* Fonts for parts of the page that are not a single piece of wording. */
  const generalFonts = [
    ['font_body', 'Body Text', 'body, input, select, textarea, button'],
    ['font_products', 'Product Names', '#detail-name, .product h4, .cart-line h3, #category-title'],
    ['font_prices', 'Prices', '#detail-price, .product .price, .cart-line strong, #form-total, #cart-total strong'],
    ['font_buttons', 'Buttons', '.button, .sizes button, .preview-switch button, .custom-units button'],
    ['font_categories', 'Category Chips', '#categories button, #category-subtitle'],
    ['font_headings', 'Other Headings', '.order-page h2, .panel-heading h2, .listing-heading h3, legend']
  ];

  const fields = [];
  for (const [tab, group, key, label, kind, original, note, where] of wording) {
    fields.push({ tab, group, key, label, kind, original, note, marks: !!where, ...(kind === 'number' ? { max: key === 'minOrder' ? 100000 : /^addin/.test(key) ? 10000 : key === 'offerPercent' ? 90 : 60 } : {}) });
    if (!where) continue;
    fields.push({ tab, group, key: 'font_' + key, label: label + ' Font', kind: 'font', original: '', note: '', where, partner: key });
    fields.push({ tab, group, key: 'color_' + key, label: label + ' Colour', kind: 'tint', original: '', note: '', where, partner: key });
    fields.push({ tab, group, key: 'style_' + key, label: label + ' Style', kind: 'style', original: '', note: '', where, partner: key });
    fields.push({ tab, group, key: 'line_' + key, label: label + ' Underline', kind: 'bool', original: false, note: '', where, partner: key });
    fields.push({ tab, group, key: 'size_' + key, label: label + ' Size', kind: 'scale', original: 100, note: '', where, partner: key });
    fields.push({ tab, group, key: 'align_' + key, label: label + ' Alignment', kind: 'align', original: '', note: '', where, partner: key });
    fields.push({ tab, group, key: 'move_' + key, label: label + ' Position', kind: 'move', original: '0,0', note: '', where, partner: key });
    /* Buttons: where the words sit inside, which way they run, and a tilt. */
    if (['heroButton', 'stripButton', 'barLabel', 'offerButton', 'addButton'].includes(key)) fields.push(
      { tab, group, key: 'btnalign_' + key, label: label + ' Text In Button', kind: 'btnalign', original: '', note: '', where, partner: key },
      { tab, group, key: 'btndir_' + key, label: label + ' Text Direction', kind: 'btndir', original: '', note: '', where, partner: key },
      { tab, group, key: 'btntilt_' + key, label: label + ' Tilt', kind: 'tilt', original: 0, note: '', where, partner: key });
  }
  /* The floating box bar's own colours. Left empty, the bar follows the main colour with cream wording and a cream button. */
  const barChoices = [
    ['barSize', 'Size', 'regular', { compact: 'Compact', regular: 'Regular', large: 'Large' }, ''],
    ['barPlace', 'Position', 'centre', { left: 'Left', centre: 'Centre', right: 'Right' }, 'On a wide screen. On phones the bar spans the screen.'],
    ['barOutline', 'Outline', 'on', { on: 'On', off: 'Off' }, '']
  ];
  for (const [key, label, original, options, note] of barChoices) fields.push({ tab: 'store', group: 'Floating Box Bar', key, label, kind: 'choice', original, options, note });
  /* Festival pictures: one file each in /assets/festivals/, named by the key. A festival with no picture yet shows the banner without one. */
  const festivals = { none: 'No Picture', 'new-year': "New Year", 'republic-day': "Republic Day", 'sekrenyi': "Sekrenyi", 'valentines-day': "Valentine's Day", 'womens-day': "Women's Day", 'holi': "Holi", 'easter': "Easter", 'aoleang': "Aoleang", 'eid': "Eid", 'moatsu': "Moatsu", 'mothers-day': "Mother's Day", 'fathers-day': "Father's Day", 'tuluni': "Tuluni", 'friendship-day': "Friendship Day", 'independence-day': "Independence Day", 'raksha-bandhan': "Raksha Bandhan", 'teachers-day': "Teachers' Day", 'durga-puja': "Durga Puja", 'diwali-1': 'Diwali 1', 'diwali-2': 'Diwali 2', 'diwali-3': 'Diwali 3', 'diwali-4': 'Diwali 4', 'diwali-5': 'Diwali 5', 'diwali-6': 'Diwali 6', 'diwali-7': 'Diwali 7', 'diwali-8': 'Diwali 8', 'diwali-9': 'Diwali 9', 'tokhu-emong': "Tokhu Emong", 'childrens-day': "Children's Day", 'hornbill-festival': "Hornbill Festival", 'christmas-1': 'Christmas 1', 'christmas-2': 'Christmas 2', 'christmas-3': 'Christmas 3', 'christmas-4': 'Christmas 4', 'christmas-5': 'Christmas 5', 'christmas-6': 'Christmas 6', 'christmas-7': 'Christmas 7', 'christmas-8': 'Christmas 8', 'christmas-9': 'Christmas 9', 'christmas-10': 'Christmas 10', 'year-end-1': 'Year-End Sale 1', 'year-end-2': 'Year-End Sale 2', 'year-end-3': 'Year-End Sale 3', 'year-end-4': 'Year-End Sale 4', 'year-end-5': 'Year-End Sale 5', 'weekend-special': "Weekend Special", 'store-anniversary': "Our Anniversary", 'birthday-month': "Birthday Month" };
  /* Festival pictures made as a background with an empty middle; the wording that reads best on each (the rest take light wording). */
  const festivalInk = { 'christmas-4': 'dark', 'christmas-5': 'dark', 'diwali-2': 'dark', 'diwali-5': 'dark', 'diwali-7': 'dark', 'year-end-1': 'dark', 'year-end-3': 'dark', 'year-end-4': 'dark', 'christmas-7': 'dark', 'christmas-8': 'dark', 'christmas-9': 'dark', 'diwali-9': 'dark', 'year-end-5': 'dark' };
  /* Pictures whose empty space is on the left (the bakes are on the right); the rest are empty in the middle. */
  const festivalAlign = { 'diwali-5': 'left', 'year-end-1': 'left', 'year-end-4': 'left', 'christmas-7': 'left' };
  /* Banner layout and the photos placed in it, set on the Offers page (as tiles and buttons, not dropdowns). */
  const offerChoice = (group, key, label, original, options, note = '') => ({ tab: 'offer', group, key, label, kind: 'choice', original, options, note });
  fields.splice(fields.findIndex(f => f.key === 'offerImage') + 1, 0,
    offerChoice('Banner Layout', 'offerPlace', 'Picture Position', 'behind', { behind: 'Behind', left: 'Left', right: 'Right', top: 'Above' }, 'Where the festival or own picture goes. On a phone, Left and Right sit above the words.'),
    offerChoice('Banner Layout', 'offerAlign', 'Words Position', 'auto', { auto: 'Automatic', left: 'Left', centre: 'Centre', right: 'Right' }, 'Automatic leaves the bakes in each festival picture showing.'),
    offerChoice('Banner Layout', 'offerVAlign', 'Words Height', 'middle', { top: 'Top', middle: 'Middle', bottom: 'Bottom' }, 'With the picture behind the words, on a wide screen.'),
    offerChoice('Banner Layout', 'offerPanel', 'Panel Behind Words', 'on', { on: 'On', off: 'Off' }, 'A soft see-through panel keeps the words easy to read on a busy picture.'),
    offerChoice('Banner Layout', 'offerInk', 'Wording Colour', 'auto', { auto: 'Automatic', light: 'Light', dark: 'Dark' }, 'With the picture behind the words. Automatic suits each festival picture.'),
    offerChoice('Banner Layout', 'offerFocus', 'Picture Focus', 'centre', { centre: 'Centre', top: 'Top', bottom: 'Bottom', left: 'Left', right: 'Right' }, 'The part of the picture kept in view when it is trimmed to fit.'),
    offerChoice('Banner Layout', 'offerHeight', 'Banner Height', 'medium', { short: 'Short', medium: 'Medium', tall: 'Tall' }),
    { tab: 'offer', group: 'Banner Photos', key: 'offerPics', label: 'Photos In The Banner', kind: 'pics', original: [], note: '' },
    offerChoice('Banner Photos', 'offerPicsSide', 'Photos Position', 'right', { left: 'Left', right: 'Right', above: 'Above', below: 'Below' }, 'Beside the words. On a phone, Left and Above sit over the words, Right and Below under them.'),
    offerChoice('Banner Photos', 'offerPicsArrange', 'Arrangement', 'row', { row: 'Row', grid: 'Grid', fan: 'Fan', stack: 'Stack' }),
    offerChoice('Banner Photos', 'offerPicsShape', 'Shape', 'square', { square: 'Square', landscape: 'Wide', portrait: 'Tall', round: 'Round' }),
    offerChoice('Banner Photos', 'offerPicsSize', 'Size', 'medium', { small: 'Small', medium: 'Medium', large: 'Large' }),
    { tab: 'offer', group: 'Banner Photos', key: 'offerPicPx', label: 'Photo Size', kind: 'px', original: 0, note: '' },
    { tab: 'offer', group: 'Banner Products', key: 'offerItems', label: 'Banner Products', kind: 'items', original: [], note: '' },
    { tab: 'offer', group: 'Banner Layout', key: 'offerFree', label: 'Free Design', kind: 'free', original: { on: false }, note: '' },
    /* The see-through box behind the words: its colour, how solid it is (-1 = suits the picture), blur and corners. */
    { tab: 'offer', group: 'Banner Layout', key: 'offerPanelColour', label: 'Box Colour', kind: 'tint', original: '', note: '', follows: '#1e0c09', followsLabel: 'Suits The Picture' },
    { tab: 'offer', group: 'Banner Layout', key: 'offerPanelOpacity', label: 'Box Opacity', kind: 'range', min: -1, max: 100, original: -1, note: '' },
    { tab: 'offer', group: 'Banner Layout', key: 'offerPanelBlur', label: 'Box Blur', kind: 'range', min: 0, max: 24, original: 5, note: '' },
    { tab: 'offer', group: 'Banner Layout', key: 'offerPanelRadius', label: 'Box Corners', kind: 'range', min: 0, max: 60, original: 18, note: '' },
    /* The owner's own layouts, saved from Free Design to use again. */
    { tab: 'offer', group: 'Banner Layout', key: 'offerMyLayouts', label: 'My Layouts', kind: 'layouts', original: [], note: '' });
  fields.push({tab:'offer',group:'Template Library',key:'offerTemplateGroups',label:'Template Groups',kind:'templateGroups',original:[]}, {tab:'offer',group:'Template Library',key:'offerTemplates',label:'My Templates',kind:'templates',original:[]}, {tab:'offer',group:'Template Library',key:'offerHiddenBanners',label:'Removed Banners',kind:'hiddenBanners',original:[]});
  /* Edit The Storefront: any text on the storefront reworded (by what it says) or restyled and moved (by what it says, or by its
     box for text that changes with the choices). */
  fields.unshift({ tab: 'store', group: 'Edit On The Page', key: 'storeWords', label: 'Changed Wording', kind: 'words', original: {}, note: '' }, { tab: 'store', group: 'Edit On The Page', key: 'storeLook', label: 'Changed Looks', kind: 'looks', original: {}, note: '' });
  fields.splice(fields.findIndex(f => f.key === 'offerImage'), 0, { tab: 'offer', group: 'Festival Banner', key: 'offerFestival', label: 'Festival Picture', kind: 'choice', original: 'none', options: festivals, note: 'Ready-made pictures. Own Picture, if set, is used instead.' });
  for (const [key, label, follows, followsLabel] of [['offerBg', 'Banner Colour', '#f6ecdf', 'Light Cream'], ['badgeBg', 'Badge Colour', 'main', 'Follows Main Colour'], ['badgeText', 'Badge Wording Colour', '#fffcf8', 'Cream']]) fields.push({ tab: 'offer', group: key === 'offerBg' ? 'Festival Banner' : 'Discounts', key, label, kind: 'tint', original: '', note: '', follows, followsLabel });
  const barColours = [['barBg', 'Bar Colour', 'main', 'Follows Main Colour'], ['barText', 'Wording Colour', '#fffcf8', 'Cream'], ['barButton', 'Button Colour', '#fffcf8', 'Cream'], ['barOutlineColour', 'Outline Colour', '#d9ad5c', 'Gold']];
  for (const [key, label, follows, followsLabel] of barColours) fields.push({ tab: 'store', group: 'Floating Box Bar', key, label, kind: 'tint', original: '', note: '', follows, followsLabel });
  for (const [key, label, where] of generalFonts) fields.push({ tab: 'look', group: 'Fonts', key, label, kind: 'font', original: '', note: '', where }, { tab: 'look', group: 'Fonts', key: 'size_' + key.slice(5), label: label + ' Size', kind: 'scale', original: 100, note: '', where: key === 'font_body' ? 'main p, main li, main label, .cart-meta, footer p' : where, partner: key });
  for (const [key, label, variable] of studioFonts) fields.push({ tab: 'studio', group: 'Studio Fonts', key, label, kind: 'font', original: '', note: '', where: '', studio: variable });
  /* Product panel lines that follow the size chosen (their words are worked out; their look is the owner's). */
  for (const [key, label, where] of [['packCaption', 'Size Caption', '#pack-caption'], ['packNote', 'Size Note', '#pack-note']]) {
    const part = { tab: 'store', group: 'Product Panel', note: '', where, partner: key };
    fields.push({ tab: 'store', group: 'Product Panel', key, label, kind: 'part', original: '', note: 'Its words follow the size chosen, e.g. 250 g · 4 pieces in one small box.' },
      { ...part, key: 'font_' + key, label: label + ' Font', kind: 'font', original: '' }, { ...part, key: 'color_' + key, label: label + ' Colour', kind: 'tint', original: '' }, { ...part, key: 'style_' + key, label: label + ' Style', kind: 'style', original: '' }, { ...part, key: 'line_' + key, label: label + ' Underline', kind: 'bool', original: false },
      { ...part, key: 'size_' + key, label: label + ' Size', kind: 'scale', original: 100 }, { ...part, key: 'align_' + key, label: label + ' Alignment', kind: 'align', original: '' }, { ...part, key: 'move_' + key, label: label + ' Position', kind: 'move', original: '0,0' });
  }
  for (const [key, label, where] of studioParts) {
    const part = { tab: 'studio', group: 'Studio Text Styles', note: '', where, partner: key, studio: 'part' };
    fields.push({ tab: 'studio', group: 'Studio Text Styles', key, label, kind: 'part', original: '', note: '' });
    fields.push({ ...part, key: 'font_' + key, label: label + ' Font', kind: 'font', original: '' }, { ...part, key: 'color_' + key, label: label + ' Colour', kind: 'tint', original: '' }, { ...part, key: 'style_' + key, label: label + ' Style', kind: 'style', original: '' }, { ...part, key: 'line_' + key, label: label + ' Underline', kind: 'bool', original: false }, { ...part, key: 'size_' + key, label: label + ' Size', kind: 'scale', original: 100 });
  }

  /* The design's own font for each part (read from the storefront and the Studio as drawn), shown as "Georgia (Original)". */
  const originalFonts = {"font_ribbon":"DM Sans","font_heroEyebrow":"DM Sans","font_heroTitle":"Georgia","font_heroText":"DM Sans","font_heroButton":"DM Sans","font_heroNote":"Georgia","font_ticker":"DM Sans","font_menuEyebrow":"DM Sans","font_menuTitle":"Georgia","font_menuText":"DM Sans","font_stripEyebrow":"DM Sans","font_stripTitle":"Georgia","font_stripButton":"DM Sans","font_barLabel":"DM Sans","font_boxEyebrow":"DM Sans","font_boxTitle":"Georgia","font_footerTag":"DM Sans","font_footerLine":"Georgia","font_footerClosing":"DM Sans","font_offerEyebrow":"DM Sans","font_offerTitle":"Georgia","font_offerMessage":"DM Sans","font_offerButton":"DM Sans","font_bakeryName":"Georgia","font_brandTag":"DM Sans","font_body":"DM Sans","font_products":"Georgia","font_prices":"DM Sans","font_buttons":"DM Sans","font_categories":"DM Sans","font_headings":"Georgia","font_studioHeadings":"Fraunces","font_studioBody":"Inter","font_studioFields":"DM Sans","font_studioTitle":"Fraunces","font_studioHeading":"Fraunces","font_studioMainButton":"Inter","font_studioButton":"Inter","font_studioLabel":"Inter","font_studioNote":"Inter","font_studioMenu":"Inter","font_studioText":"Inter","font_closedMessage":"DM Sans","font_addButton":"DM Sans","font_packCaption":"DM Sans","font_packNote":"DM Sans"};
  /* Whole-section text styles. "Original" leaves the design's own weight and slant. */
  const styles = { regular: { name: 'Regular', css: 'font-weight:400;font-style:normal' }, bold: { name: 'Bold', css: 'font-weight:700;font-style:normal' }, italic: { name: 'Italic', css: 'font-weight:400;font-style:italic' }, bolditalic: { name: 'Bold Italic', css: 'font-weight:700;font-style:italic' } };
  const tabs = [['store', 'Storefront'], ['order', 'Ordering'], ['offer', 'Offers'], ['look', 'Look'], ['studio', 'Studio']];
  const defaults = Object.fromEntries(fields.map(f => [f.key, f.original]));
  const limit = { text: 120, area: 400, rich: 160, list: 700, phone: 15, email: 120, handle: 30 };
  const fail = message => { throw Error(message); };
  const lines = text => String(text || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const hex = value => /^#[0-9a-f]{6}$/i.test(String(value || '')) ? String(value).toLowerCase() : null;

  /* Colour arithmetic for themes: a darker shade for pressed buttons and a pale wash for panels. */
  const parts = colour => [1, 3, 5].map(i => parseInt(colour.slice(i, i + 2), 16));
  const mix = (colour, other, share) => '#' + parts(colour).map((v, i) => Math.round(v + (parts(other)[i] - v) * share).toString(16).padStart(2, '0')).join('');
  const light = colour => { const [r, g, b] = parts(colour).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  /* How clearly a colour reads on the cream page: 4.5 or more is comfortable for wording. */
  const contrast = colour => { const a = light(colour), b = light('#fffcf8'); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
  const slotColour = (choice, presets, slots, fallback) => presets[choice]?.main || hex((slots || [])[Number(String(choice).replace('slot', ''))]?.color) || presets[fallback].main;

  function cleanSlots(value, label) {
    if (!Array.isArray(value)) return [];
    if (value.length > maxSlots) fail(label + ': up to ' + maxSlots + ' colours.');
    return value.map((slot, index) => {
      const name = String(slot?.name ?? '').trim().replace(/\s+/g, ' ').slice(0, 24) || 'Colour ' + (index + 1), color = hex(slot?.color);
      if (!color) fail(label + ': choose a colour for "' + name + '".');
      return { name, color };
    });
  }

  /* Free Design: where each part of the banner sits, for a computer and a phone, in parts of the banner (so it looks the same at
     any width). x, y, w, h in % of the banner; r rotation in degrees; z layer; fs text size in % of the banner's width; a alignment. */
  const freeKeys = ['eyebrow', 'title', 'message', 'chips', 'button', 'panel', 'pic0', 'pic1', 'pic2', 'pic3'];
  const clampN = (v, lo, hi, fallback) => { const n = Number(v); return Number.isFinite(n) ? Math.round(Math.min(hi, Math.max(lo, n)) * 100) / 100 : fallback; };
  function cleanFree(value) {
    const v = value && typeof value === 'object' ? value : {}, out = { on: v.on === true };
    for (const dev of ['desk', 'phone']) {
      const lay = v[dev]; if (!lay || typeof lay !== 'object' || !lay.items || typeof lay.items !== 'object') continue;
      const items = {};
      for (const key of freeKeys) { const it = lay.items[key]; if (!it || typeof it !== 'object') continue;
        const one = { x: clampN(it.x, -50, 150, 10), y: clampN(it.y, -50, 150, 10), w: clampN(it.w, 2, 160, 30), r: clampN(it.r, -180, 180, 0), z: Math.round(clampN(it.z, 0, 30, 1)) };
        if (key === 'panel') one.h = clampN(it.h, 2, 160, 40); else if (!/^pic/.test(key)) { one.fs = clampN(it.fs, 0.3, 30, 2); one.a = ['left', 'center', 'right'].includes(it.a) ? it.a : 'left'; }
        items[key] = one; }
      out[dev] = { ratio: clampN(lay.ratio, 0.3, 8, 3), items };
    }
    return out;
  }

  function cleanDelivery(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) fail('Set delivery availability and fees by district.');
    const base = deliveryDefaults();
    return Object.fromEntries(districts.map(name => {
      const key = districtKey(name), row = value[key] && typeof value[key] === 'object' && !Array.isArray(value[key]) ? value[key] : base[key];
      const fee = row.fee == null || row.fee === '' ? null : Number(row.fee);
      if (fee !== null && (!Number.isInteger(fee) || fee < 0 || fee > 100000)) fail(name + ' delivery fee must be a whole number from ₹0 to ₹100,000.');
      return [key, { available: row.available !== false, chargeEnabled: row.chargeEnabled === true, fee }];
    }));
  }

  const templateDesign = s => Object.fromEntries(fields.filter(f=>f.tab==='offer'&&!['offerTemplateGroups','offerTemplates','offerHiddenBanners','offerMyLayouts','offerOn','offerFrom','offerTo','offerItems','offerPercent'].includes(f.key)&&f.group!=='Discounts').filter(f=>f.key in s).map(f=>[f.key,s[f.key]]));
  /* Checks what the Studio sent and keeps only the values that differ from the originals. */
  function clean(input) {
    const saved = {};
    if (!input) return saved;
    const slots = { palette: cleanSlots(input.themeSlots, 'Your Colours'), tone: cleanSlots(input.toneSlots, 'Your Text Colours') };
    for (const field of fields) {
      if (!(field.key in input)) continue;
      let value = input[field.key];
      if (field.kind === 'bool') value = value === true || value === 'true' || value === 'on';
      else if (field.kind === 'number') {
        value = value === '' || value == null ? field.original : Number(value);
        if (!Number.isInteger(value) || value < 0 || value > field.max) fail(field.label + ' must be a whole number from 0 to ' + field.max + '.');
      } else if (field.kind === 'palette' || field.kind === 'tone') {
        const presets = field.kind === 'palette' ? palettes : tones, slot = /^slot[0-6]$/.test(value) ? slots[field.kind][Number(value.slice(4))] : null;
        if (!presets[value] && !slot) value = field.original;
      } else if (field.kind === 'slots') value = slots[field.key === 'themeSlots' ? 'palette' : 'tone'];
      else if (field.kind === 'colour') { value = hex(value) || fail(field.label + ': choose a colour.'); }
      else if (field.kind === 'tint') { value = value ? hex(value) || fail(field.label + ': choose a colour.') : ''; }
      else if (field.kind === 'style') { value = String(value || ''); if (value && !styles[value]) fail('Choose one of the listed styles.'); }
      else if (field.kind === 'font') { value = String(value || ''); if (value && !fonts[value]) fail('Choose one of the listed fonts.'); }
      else if (field.kind === 'part') value = '';
      else if (field.kind === 'choice') { value = String(value ?? ''); if (!Object.hasOwn(field.options, value)) value = field.original; }
      else if (field.kind === 'words') {
        /* original wording -> the owner's wording; plain text only, a few hundred at most */
        const kept = {};
        if (value && typeof value === 'object' && !Array.isArray(value)) for (const [from, to] of Object.entries(value).slice(0, 400)) {
          const a = String(from).trim().slice(0, 160), b = String(to ?? '').replace(/\s+/g, ' ').trim().slice(0, 120);
          if (/^[a-z]+\|./.test(a) && b && a.slice(a.indexOf('|') + 1) !== b) kept[a] = b;
        }
        value = kept;
      }
      else if (field.kind === 'templateGroups') {
        if(!Array.isArray(value)||value.length>30)fail('Save up to 30 custom template groups.');
        value=[...new Set(value.map(v=>String(v).trim()))];if(value.some(v=>!v||v.length>40))fail('Give each group a name of up to 40 characters.');
      }
      else if (field.kind === 'hiddenBanners') {
        if(!Array.isArray(value)||value.length>Object.keys(festivals).length-1)fail('Removed banner list is invalid.');
        value=[...new Set(value.map(v=>String(v)))];if(value.some(v=>!Object.hasOwn(festivals,v)||v==='none'))fail('Choose a built-in banner from the list.');
      }
      else if (field.kind === 'templates') {
        if(!Array.isArray(value)||value.length>60)fail('Save up to 60 banner templates.');
        value=value.map(t=>{if(!t||!/^template-[a-z0-9-]{1,60}$/.test(t.id)||typeof t.name!=='string'||!t.name.trim()||t.name.length>40||typeof t.group!=='string'||!t.group.trim()||t.group.length>40||!/^\/(assets|media)\/[A-Za-z0-9_./-]+$/.test(t.image||'')||t.image.includes('..'))fail('Each template needs a name, group and picture.');return {id:t.id,name:t.name.trim(),group:t.group.trim(),image:t.image,design:clean(templateDesign(t.design||{}))};});
        if(new Set(value.map(t=>t.id)).size!==value.length)fail('Each template needs a different ID.');
      }
      else if (field.kind === 'free') value = cleanFree(value);
      else if (field.kind === 'delivery') value = cleanDelivery(value);
      else if (field.kind === 'looks') { const kept = {}; if (value && typeof value === 'object' && !Array.isArray(value)) for (const [k, l] of Object.entries(value).slice(0, 300)) { const key = String(k).trim().slice(0, 160); if (!/^[a-z]+\|./.test(key) || !l || typeof l !== 'object') continue; const o = {};
          if (/^#[0-9a-f]{6}$/i.test(l.c)) o.c = String(l.c).toLowerCase(); if (Object.hasOwn(fonts, l.f)) o.f = l.f; const sz = Math.round(Number(l.s)); if (sz >= 50 && sz <= 300 && sz !== 100) o.s = sz;
          for (const b of ['b', 'i', 'u']) if (l[b] === true) o[b] = true; if (['left', 'center', 'right'].includes(l.a)) o.a = l.a; for (const m of ['x', 'y']) { const n = Math.round(Number(l[m])); if (n && Math.abs(n) <= 600) o[m] = n; }
          if (Object.keys(o).length) kept[key] = o; } value = kept; }
      else if (field.kind === 'range') { const n = Math.round(Number(value)); value = Number.isFinite(n) && n >= field.min && n <= field.max ? n : field.original; }
      else if (field.kind === 'layouts') value = (Array.isArray(value) ? value : []).slice(0, 12).map(l => { const name = plain(String(l?.name || '')).trim().slice(0, 30) || 'My Layout', free = cleanFree({ on: true, desk: l?.desk, phone: l?.phone }), look = {}; for (const k of ['offerPanel', 'offerInk', 'offerPanelColour', 'offerPanelOpacity', 'offerPanelBlur', 'offerPanelRadius']) if (l?.look && k in l.look) look[k] = l.look[k]; const kept = clean(look); return { name, ...(free.desk ? { desk: free.desk } : {}), ...(free.phone ? { phone: free.phone } : {}), look: kept }; }).filter(l => l.desk || l.phone);
      else if (field.kind === 'px') { const n = Math.round(Number(value)); value = n >= 40 && n <= 400 ? n : 0; }
      else if (field.kind === 'btnalign') { value = String(value || ''); if (!['left', 'center', 'right'].includes(value)) value = ''; }
      else if (field.kind === 'btndir') { value = String(value || ''); if (!['up', 'down'].includes(value)) value = ''; }
      else if (field.kind === 'tilt') { const n = Math.round(Number(value)); value = Number.isFinite(n) ? Math.max(-45, Math.min(45, n)) : 0; }
      else if (field.kind === 'align') { value = String(value || ''); if (!['left', 'centre', 'right', 'justify'].includes(value)) value = ''; }
      else if (field.kind === 'move') { const [x, y] = String(value || '').split(',').map(v => Math.round(Number(v))); value = [x, y].every(Number.isFinite) ? Math.max(-600, Math.min(600, x)) + ',' + Math.max(-600, Math.min(600, y)) : '0,0'; }
      else if (field.kind === 'scale') { const n = Math.round(Number(value) / 5) * 5; value = Number.isFinite(n) && n >= 50 && n <= 200 ? n : field.original; }
      else if (field.kind === 'items') value = [...new Set((Array.isArray(value) ? value : []).map(String))].filter(id => /^[A-Za-z0-9_-]{1,80}$/.test(id)).slice(0, 300);
      else if (field.kind === 'pics') {
        value = (Array.isArray(value) ? value : []).map(v => String(v || '').trim()).filter(Boolean);
        if (value.length > 4) fail(field.label + ': up to four photos.');
        if (value.some(v => !/^\/(assets|media)\/[A-Za-z0-9_./-]+$/.test(v))) fail('Add the photos using the buttons.');
      }
      else if (field.kind === 'date') {
        value = String(value || '').trim();
        if (value && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)))) fail(field.label + ': choose a date.');
      }
      else if (field.kind === 'image') {
        value = String(value || '').trim() || field.original;
        if (value && !/^\/(assets|media)\/[A-Za-z0-9_./-]+$/.test(value)) fail('Upload the photo using the button.');
      } else {
        value = String(value ?? '').replace(/\r\n/g, '\n').trim();
        if (field.marks || field.key === 'ticker') value = cleanSpans(value);
        if (!plain(value).trim()) value = field.original;
        if (plain(value).length > limit[field.kind] || value.length > 6000) fail(field.label + ' is too long.');
        if (field.kind === 'text') value = value.replace(/\n+/g, ' ');
        if (field.kind === 'phone') { value = value.replace(/[^\d]/g, ''); if (value.length < 8 || value.length > 15) fail('Enter the WhatsApp number with its country code, digits only.'); }
        if (field.kind === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) fail('Enter a valid email address.');
        if (field.kind === 'handle') { value = value.replace(/^@/, ''); if (!/^[A-Za-z0-9._]{1,30}$/.test(value)) fail('Enter the Instagram name without spaces.'); }
        if (field.kind === 'list') {
          const items = [...new Set(lines(value))];
          if (!items.length || items.length > 16) fail(field.label + ' needs between 1 and 16 lines.');
          if (items.some(item => plain(item).length > 40 || (field.marks ? /[·×,<>]/ : /[·×,*<>_]/).test(item))) fail(field.label + ': keep each line short, without commas or symbols.');
          value = items.join('\n');
        }
      }
      if (!same(value, field.original)) saved[field.key] = value;
    }
    return saved;
  }

  const merge = saved => { const out={...defaults,...(saved||{})}; out.deliveryRates=cleanDelivery(out.deliveryRates||deliveryDefaults()); return out };
  const escape = text => String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /* Wording to HTML: rows from new lines, **bold**, *italic* and __underline__ from their marks. */
  /* Part of the wording in its own colour, font or size: {{c=#a52a2a;f=Lora;s=120}}words{{/}}. Only a real colour, a listed
     font and 50-300% are kept; anything else is dropped and its words stay as plain text. */
  const spanParts = spec => { const out = {}; for (const part of String(spec).split(';')) { const at = part.indexOf('='), k = part.slice(0, at).trim(), v = part.slice(at + 1).trim(); if (k === 'c' && /^#[0-9a-f]{6}$/i.test(v)) out.c = v.toLowerCase(); else if (k === 'f' && Object.hasOwn(fonts, v)) out.f = v; else if (k === 's' && /^\d+$/.test(v) && +v >= 50 && +v <= 300 && +v !== 100) out.s = +v; } return out; };
  const spanSpec = o => [o.c && 'c=' + o.c, o.f && 'f=' + o.f, o.s && 's=' + o.s].filter(Boolean).join(';');
  /* Keeps only well-formed, valid spans (not nested); a stray opener or closer is removed. */
  const cleanSpans = text => { let open = false; return String(text).replace(/\{\{([^{}]*)\}\}/g, (m, spec) => { if (spec === '/') { if (!open) return ''; open = false; return m; } if (open) return ''; const kept = spanSpec(spanParts(spec)); if (!kept) return '\u0000'; open = true; return '{{' + kept + '}}'; }).replace(/\u0000([\s\S]*?)\{\{\/\}\}/g, '$1').replace(/\u0000/g, '') + (open ? '{{/}}' : ''); };
  const spanHtml = text => text.replace(/\{\{([^{}]*)\}\}([\s\S]*?)\{\{\/\}\}/g, (m, spec, inner) => { const o = spanParts(spec), css = [o.c && 'color:' + o.c, o.f && 'font-family:' + fonts[o.f].css.replace(/"/g, "'"), o.s && 'font-size:' + o.s + '%'].filter(Boolean).join(';'); return css ? '<span class="kz-span" style="' + css + '">' + inner + '</span>' : inner; });
  const btnWords = text => '<span class="btn-words">' + rich(text) + '</span>';
  const rich = text => spanHtml(escape(text)).replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*\n]+)\*/g, '<em>$1</em>').replace(/__([^_\n]+)__/g, '<u>$1</u>').replace(/\n/g, ' <br>');
  const plain = text => String(text).replace(/\{\{[^{}]*\}\}/g, '').replace(/\*\*|__|\*/g, '').replace(/\n/g, ' ');

  /* The colours in use, worked out from the chosen preset or the owner's own slot. */
  function colours(site) {
    const s = merge(site), main = slotColour(s.palette, palettes, s.themeSlots, 'wine'), text = slotColour(s.tone, tones, s.toneSlots, 'chocolate');
    return { main, deep: main === '#6c1e1f' ? '#5a1819' : mix(main, '#000000', 0.18), wash: main === '#6c1e1f' ? '#f4e8e6' : mix(main, '#ffffff', 0.9), text };
  }

  /* The colour a palette or text-colour setting currently points at. */
  function chosen(site, field) {
    const s = merge(site), palette = field.kind === 'palette';
    return slotColour(s[field.key], palette ? palettes : tones, palette ? s.themeSlots : s.toneSlots, field.original);
  }

  /* The Studio's own look: only what differs from its built-in design is returned, as CSS variables. */
  function studioLook(site) {
    const s = merge(site), vars = {}, load = new Set();
    if (s.studioPalette !== 'wine') { const main = slotColour(s.studioPalette, palettes, s.themeSlots, 'wine'); vars['--wine'] = main; vars['--deep-wine'] = mix(main, '#000000', 0.32); }
    if (s.studioTone !== 'chocolate') vars['--ink'] = slotColour(s.studioTone, tones, s.toneSlots, 'chocolate');
    for (const field of fields.filter(f => f.studio && !f.partner)) { const font = fonts[s[field.key]]; if (!font) continue; vars[field.studio] = font.css; if (font.load) load.add(font.load); }
    const rules = [];
    for (const field of fields.filter(f => f.studio && f.partner)) {
      const value = s[field.key];
      if (!value || (field.kind === 'scale' && value === 100)) continue;
      if (field.kind === 'scale') rules.push(field.where + '{zoom:' + value / 100 + '}');
      else if (field.kind === 'font') { const font = fonts[value]; if (!font) continue; if (font.load) load.add(font.load); rules.push(field.where + '{font-family:' + font.css + ' !important}'); }
      else rules.push(field.where + '{' + (field.kind === 'tint' ? 'color:' + value : field.kind === 'style' ? styles[value].css.split(';').join(' !important;') : 'text-decoration:underline;text-underline-offset:.16em') + ' !important}');
    }
    return { vars, css: rules.join('\n'), names: ['--wine', '--deep-wine', '--ink', ...studioFonts.map(f => f[2])], fontsUrl: load.size ? 'https://fonts.googleapis.com/css2?' + [...load].map(family => 'family=' + family).join('&') + '&display=swap' : '' };
  }

  /* The Assorted box flavours and the fruit list follow the settings, on the server and in the browser. */
  function useLists(site) {
    const choices = root.KezetuhChoices;
    if (!choices) return;
    const all = merge(site);
    for (const [key, list] of [['fruits', 'fruits'], ['toppings', 'toppings'], ['mixBases', 'bases']]) {
      const next = lines(key === 'mixBases' && all[key] === 'Classic\nMilk\nDark\nBlondie' ? 'Classic\nDark\nBlondie' : all[key]);
      if (next.length && choices[list]) choices[list].splice(0, choices[list].length, ...next);
    }
    /* The festival banner's store-wide discount. */
    if (choices.offer) { const end = all.offerFrom && all.offerTo && all.offerTo < all.offerFrom; Object.assign(choices.offer, { on: !!all.offerOn && !end, from: all.offerFrom || '', to: all.offerTo || '', percent: Number(all.offerPercent) || 0, items: Array.isArray(all.offerItems) ? all.offerItems.slice() : [] }); }
    /* What nuts add to a brownie or a chocolate bar. */
    if (choices.rates) for (const group of ['Brownies', 'Chocolates']) {
      const rate = choices.rates[group.toLowerCase()];
      rate['Nuts'] = Number(all['addin' + group + 'Nuts']) || 0;
      rate['Fruit & Nuts'] = Number(all['addin' + group + 'Fruit']) || 0;
    }
  }

  /* Earliest date a customer may pick, as YYYY-MM-DD in India time. */
  function earliestDate(site, now = new Date()) {
    const day = new Date(now.getTime() + (Number(merge(site).noticeDays) || 0) * 864e5);
    return day.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  }

  /* Style rules for the chosen fonts and the banner colours, and the list of fonts to fetch. */
  function styling(site) {
    const s = merge(site), rules = [], load = new Set();
    for (const field of fields.filter(f => f.kind === 'font' && !f.studio)) {
      const font = fonts[s[field.key]];
      if (!font) continue;
      if (font.load) load.add(font.load);
      rules.push(field.where.split(',').map(part => part.trim()).flatMap(part => [part, part + ' em']).join(',') + '{font-family:' + font.css + ' !important}');
    }
    for (const l of Object.values(s.storeLook || {})) { const font = fonts[l?.f]; if (font?.load) load.add(font.load); }
    for (const field of fields.filter(f => f.marks || f.key === 'ticker')) for (const m of String(s[field.key] || '').matchAll(/\{\{[^{}]*?f=([^;{}]+)/g)) { const font = fonts[m[1].trim()]; if (font?.load) load.add(font.load); }
    for (const field of fields.filter(f => f.partner && f.kind !== 'font' && !f.studio)) {
      const value = s[field.key];
      if (!value || (field.kind === 'scale' && value === 100)) continue;
      if (field.kind === 'scale') { rules.push(field.where + '{zoom:' + value / 100 + '}'); continue; }
      if (field.kind === 'align') { rules.push(field.where + '{text-align:' + (value === 'centre' ? 'center' : value) + ' !important;align-self:' + ({ left: 'flex-start', centre: 'center', right: 'flex-end', justify: 'stretch' })[value] + ' !important}'); continue; }
      if (field.kind === 'btnalign') {
        /* A button is usually only as wide as its words, so it is given room on the far side and the words visibly move
           (a banner button placed by hand gets its room from its own width instead). */
        const room = { left: 'padding-right:4.5em', right: 'padding-left:4.5em', center: 'padding-left:2.75em;padding-right:2.75em' }[value];
        rules.push(field.where + '{justify-content:' + ({ left: 'flex-start', center: 'center', right: 'flex-end' })[value] + ' !important;text-align:' + value + ' !important}' + field.where + ':not(.free-d *,.free-p *){' + room.replace(/;/g, ' !important;') + ' !important}');
        continue;
      }
      if (field.kind === 'btndir') {
        /* Upright words: the button narrows to them (an upright pill) instead of becoming a tall wide block. */
        rules.push(field.where + ' > :is(.btn-words,.kz-lead){display:inline-block;writing-mode:vertical-rl;text-orientation:mixed' + (value === 'up' ? ';transform:rotate(180deg)' : '') + '}' + field.where + '{width:fit-content !important;max-width:none !important;padding:1.1em .9em !important;justify-content:center !important}');
        /* Placed by hand: it stays centred where the button was (across and down; 1.6em is about half the button's height lying flat). */
        if (field.key === 'btndir_offerButton') rules.push('@media(min-width:761px){.offer-banner.free-d .offer-button{left:calc((var(--dx,0) + var(--dw,30) / 2) * 1%) !important;translate:-50% calc(-50% + 1.6em) !important}}@media(max-width:760px){.offer-banner.free-p .offer-button{left:calc((var(--px,0) + var(--pw,30) / 2) * 1%) !important;translate:-50% calc(-50% + 1.6em) !important}}');
        continue;
      }
      if (field.kind === 'tilt') { rules.push(field.where + ' > :is(.btn-words,.kz-lead){display:inline-block;rotate:' + value + 'deg}'); continue; }
      if (field.kind === 'move') { if (value === '0,0') continue; const [x, y] = value.split(','); rules.push(field.where + '{translate:' + x + 'px ' + y + 'px !important}'); continue; }
      const rule = field.kind === 'tint' ? 'color:' + value : field.kind === 'style' ? styles[value].css.split(';').join(' !important;') : 'text-decoration:underline;text-underline-offset:.16em;text-decoration-thickness:.07em';
      rules.push(field.where + '{' + rule + ' !important}');
    }
    rules.push('.storefront-theme :is(.ribbon,.eyebrow,.handnote,.ticker,.footer-bottom,.wordmark,.button) :is(strong,b.kz-b){font-weight:800}.storefront-theme u{text-underline-offset:.16em;text-decoration-thickness:.07em}');
    rules.push('.storefront-theme .ticker{background:' + s.tickerBg + ';color:' + s.tickerText + '}.storefront-theme .ticker b{color:' + s.tickerStar + '}');
    /* The count badge matches the button, and their wording takes the bar's colour unless the button text has its own. */
    if (s.barBg) rules.push('.storefront-theme #floating-box{background:' + s.barBg + '}.storefront-theme #floating-box :is(.bag-count,.fb-go){color:' + s.barBg + '}');
    if (s.barText) rules.push('.storefront-theme #floating-box{color:' + s.barText + '}');
    if (s.barButton) rules.push('.storefront-theme #floating-box :is(.bag-count,.fb-go){background:' + s.barButton + '}');
    if (s.barOutline === 'off') rules.push('.storefront-theme #floating-box{border-color:transparent}');
    else if (s.barOutlineColour) rules.push('.storefront-theme #floating-box{border-color:' + s.barOutlineColour + '}');
    if (s.barSize === 'compact') rules.push('.storefront-theme #floating-box{min-height:50px;padding:6px 6px 6px 12px;font-size:13px;gap:10px}.storefront-theme #floating-box .bag-count{width:24px;height:24px;font-size:12px}.storefront-theme #floating-box .fb-go{padding:8px 14px}@media(min-width:701px){.storefront-theme #floating-box{width:min(440px,calc(100% - 32px))}}');
    if (s.barSize === 'large') rules.push('.storefront-theme #floating-box{min-height:72px;padding:11px 11px 11px 20px;font-size:17px;gap:14px}.storefront-theme #floating-box .bag-count{width:34px;height:34px;font-size:16px}.storefront-theme #floating-box .fb-go{padding:14px 22px}@media(min-width:701px){.storefront-theme #floating-box{width:min(640px,calc(100% - 32px))}}@media(max-width:380px){.storefront-theme #floating-box{font-size:15px;padding-left:14px}.storefront-theme #floating-box .fb-go{padding:13px 16px}}');
    if (s.barPlace === 'left') rules.push('@media(min-width:701px){.storefront-theme #floating-box{left:24px;right:auto;transform:none}}');
    if (s.barPlace === 'right') rules.push('@media(min-width:701px){.storefront-theme #floating-box{left:auto;right:24px;transform:none}}');
    return { css: rules.join('\n'), fontsUrl: load.size ? 'https://fonts.googleapis.com/css2?' + [...load].map(family => 'family=' + family).join('&') + '&display=swap' : '', fields: fields.filter(f => f.partner && !f.studio && s[f.key] && (f.kind !== 'font' || fonts[s[f.key]]) && (f.kind !== 'scale' || s[f.key] !== 100) && (f.kind !== 'move' || s[f.key] !== '0,0')) };
  }

  /* On wider screens a different font must not push wording onto an extra line: the text is set a
     little smaller until it keeps the lines it had. Phones are handled by the storefront's own fitting. */
  function keepLines(doc, sheet, chosen) {
    const view = doc.defaultView;
    if (!view || !chosen.length || !view.matchMedia || view.matchMedia('(max-width:700px)').matches) return;
    const count = el => { const range = doc.createRange(); range.selectNodeContents(el); return new Set([...range.getClientRects()].filter(r => r.width > 1).map(r => Math.round(r.top))).size; };
    const sized = chosen.filter(f => f.kind === 'scale').map(f => f.where).join(',');
    /* Every earlier fitting is undone first (a text whose font was put back keeps no smaller size). Only a font or
       style can add a line; upright or tilted button words are not lines, so those buttons are left alone. */
    doc.querySelectorAll('[data-kz-font]').forEach(el => { el.style.fontSize = ''; delete el.dataset.kzFont; });
    const turned = el => [el, el.querySelector(':scope > :is(.btn-words,.kz-lead)')].some(x => x && (view.getComputedStyle(x).writingMode !== 'horizontal-tb' || !['none', '0deg'].includes(view.getComputedStyle(x).rotate)));
    const targets = chosen.filter(f => ['font', 'style', 'bool'].includes(f.kind)).flatMap(field => [...doc.querySelectorAll(field.where)]).filter(el => el.offsetParent && !el.closest('.ticker,#offer-banner') && !el.matches('body,input,select,textarea') && !(sized && el.matches(sized)) && !turned(el)).slice(0, 80);
    doc.documentElement.classList.add('kz-fitting');
    sheet.disabled = true;
    const before = targets.map(count);
    sheet.disabled = false;
    targets.forEach((el, index) => {
      if (!before[index] || count(el) <= before[index]) return;
      const base = parseFloat(view.getComputedStyle(el).fontSize);
      el.dataset.kzFont = '1';
      for (let size = base - 0.5; size >= base * 0.72; size -= 0.5) { el.style.fontSize = size + 'px'; if (count(el) <= before[index]) return; }
    });
    void doc.documentElement.offsetWidth;
    doc.documentElement.classList.remove('kz-fitting');
  }

  /* Puts the settings on the storefront page. Safe to call more than once. */
  function paint(site, doc = root.document) {
    if (!doc) return;
    const s = merge(site), all = selector => [...doc.querySelectorAll(selector)], one = selector => doc.querySelector(selector);
    const text = (selector, value) => all(selector).forEach(el => { if (el.textContent !== value) el.textContent = value; });
    const html = (selector, value) => all(selector).forEach(el => { if (el.innerHTML !== value) el.innerHTML = value; });
    const theme = colours(s), style = doc.documentElement.style;
    style.setProperty('--wine', theme.main); style.setProperty('--wine-deep', theme.deep); style.setProperty('--wine-wash', theme.wash);
    style.setProperty('--ink', theme.text); style.setProperty('--dark', theme.text);
    one('meta[name="theme-color"]')?.setAttribute('content', theme.main);

    const look = styling(s);
    let sheet = one('#kz-site-style');
    if (!sheet && doc.head) { sheet = doc.createElement('style'); sheet.id = 'kz-site-style'; doc.head.append(sheet); }
    if (sheet && sheet.textContent !== look.css) sheet.textContent = look.css;
    let link = one('#kz-site-fonts');
    if (look.fontsUrl && !link && doc.head) { link = doc.createElement('link'); link.id = 'kz-site-fonts'; link.rel = 'stylesheet'; doc.head.append(link); }
    if (link && link.getAttribute('href') !== look.fontsUrl) { if (look.fontsUrl) link.setAttribute('href', look.fontsUrl); else link.remove(); }
    const settle = () => { try { keepLines(doc, sheet, look.fields); doc.defaultView?.dispatchEvent(new doc.defaultView.Event('resize')); } catch {} };
    if (sheet && doc.defaultView && !doc.defaultView.KezetuhFontWatch) {
      doc.defaultView.KezetuhFontWatch = true;
      let timer = 0;
      doc.defaultView.addEventListener('resize', e => { if (e.isTrusted) { clearTimeout(timer); timer = setTimeout(() => { try { keepLines(doc, one('#kz-site-style'), styling(root.KezetuhSiteNow || root.KezetuhSiteSaved).fields); } catch {} }, 180); } });
    }
    if (look.fields.length && doc.fonts?.ready) doc.fonts.ready.then(() => setTimeout(settle, 60));

    /* A label that sits before another element (the name before its tagline, a button's words before its arrow). */
    const lead = (selector, value) => all(selector).forEach(el => { let holder = el.querySelector(':scope > bdi.kz-lead'); if (!holder) { holder = doc.createElement('bdi'); holder.className = 'kz-lead'; if (el.firstChild?.nodeType === 3) el.firstChild.replaceWith(holder); else el.prepend(holder); } if (holder.innerHTML !== value) holder.innerHTML = value; });
    html('.ribbon', rich(s.ribbon));
    paintOffer(s, doc, theme);
    lead('#add-main', rich(s.addButton));
    lead('header .wordmark, footer .wordmark', rich(s.bakeryName));
    html('header .wordmark span', rich(s.brandTag));
    html('footer .wordmark span', rich(s.footerTag.toUpperCase()));
    html('.hero .eyebrow', rich(s.heroEyebrow.toUpperCase()));
    html('.hero h1', rich(s.heroTitle));
    html('.hero-copy > p', rich(s.heroText));
    lead('.hero .button.primary', rich(s.heroButton) + ' ');
    html('.hero .handnote', rich(s.heroNote));
    const photo = one('.hero-main'), image = root.KezetuhImageUrl?.(s.heroImage) || s.heroImage;
    if (photo && !photo.getAttribute('src').startsWith(s.heroImage)) photo.setAttribute('src', image);
    const phrases = lines(s.ticker).map(phrase => rich(phrase.toUpperCase()));
    html('.ticker > div', [...phrases, ...phrases].map(phrase => phrase + ' <b>✦</b>').join(' ').replace(/ <b>✦<\/b>$/, ''));

    html('#menu .section-heading .eyebrow', rich(s.menuEyebrow.toUpperCase()));
    html('#menu .section-heading h2', rich(s.menuTitle));
    html('#menu .section-heading > p', rich(s.menuText));
    html('.order-strip .eyebrow', rich(s.stripEyebrow.toUpperCase()));
    html('.order-strip h2', rich(s.stripTitle));
    html('#floating-box .fb-go', btnWords(s.barLabel));
    const stripButton = one('.order-strip .button');
    if (stripButton && stripButton.innerHTML !== btnWords(s.stripButton) + ' ↗') stripButton.innerHTML = btnWords(s.stripButton) + ' ↗';
    html('.order-page .section-heading .eyebrow', rich(s.boxEyebrow.toUpperCase()));
    html('.order-page .section-heading h1', rich(s.boxTitle));

    const pretty = '+' + s.whatsapp.replace(/^(\d{2})(\d{5})(\d+)$/, '$1 $2 $3');
    all('a[href^="https://wa.me/"]').forEach(link => { link.href = 'https://wa.me/' + s.whatsapp; if (link.closest('footer')) link.textContent = 'WhatsApp · ' + pretty + ' ↗'; });
    all('a[href^="mailto:"]').forEach(link => { link.href = 'mailto:' + s.email; link.textContent = s.email + (link.closest('footer') ? ' ↗' : ''); });
    all('a.insta').forEach(link => { link.href = 'https://www.instagram.com/' + s.instagram + '/'; link.textContent = '@' + s.instagram + ' ↗'; });
    html('.footer-main > p', rich(s.footerLine));
    html('.footer-bottom > span:last-child', rich(s.footerClosing));
    const copyright = one('.footer-bottom > span:first-child');
    if (copyright && copyright.lastChild?.nodeType === 3) copyright.lastChild.nodeValue = ' ' + plain(s.bakeryName) + ' ' + plain(s.brandTag);
    const stamp = one('.footer-stamp'), logo = root.KezetuhImageUrl?.(s.logo) || s.logo;
    if (stamp && !stamp.getAttribute('src').startsWith(s.logo)) stamp.setAttribute('src', logo);

    /* Paused: the menu stays, the order buttons do not. */
    doc.body?.classList.toggle('orders-paused', !!s.closed);
    let notice = one('#paused-note');
    if (s.closed && !notice && one('header')) { notice = doc.createElement('div'); notice.id = 'paused-note'; notice.setAttribute('role', 'status'); one('header').after(notice); }
    if (notice) { notice.hidden = !s.closed; if (notice.innerHTML !== rich(s.closedMessage)) notice.innerHTML = rich(s.closedMessage); }
    const date = one('#order-date');
    if (date) date.min = earliestDate(s);
  }

  /* Is the banner showing today (India time)? */
  function offerShowing(site, now = new Date()) {
    const s = merge(site), day = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    return !!s.offerOn && (!s.offerFrom || day >= s.offerFrom) && (!s.offerTo || day <= s.offerTo);
  }
  const shortDate = value => new Date(value + 'T12:00:00+05:30').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
  /* The festival banner. Picture: the owner's, else the festival's, else none. The layout comes from the Offers page as classes:
     place-* (picture behind / left / right / above / none), align-* and valign-* (words), panel-*, height-*, and pics-* for the
     photos placed in it. The storefront says where a tap leads and what the discount chip says (KezetuhOfferInfo); the Studio
     preview shows the banner even when it is switched off (KezetuhOfferForce). */
  const focusAt = { centre: '50% 50%', top: '50% 0%', bottom: '50% 100%', left: '0% 50%', right: '100% 50%' };
  /* Free Design: each part takes its place from the layout for the screen it is on. A part the layout does not mention yet
     (a photo added later) gets a place of its own so it still shows. */
  const freeParts = { eyebrow: '.offer-eyebrow', title: '.offer-title', message: '.offer-message', chips: '.offer-chips', button: '.offer-button', panel: '.offer-free-panel' };
  /* A part the layout does not have yet (a photo or the discount chips added later) gets a place of its own, so it always shows. */
  const freeDefault = (key, p) => /^pic/.test(key) ? { x: 62 + Number(key.slice(3)) * 9, y: 25, w: p === 'd' ? 14 : 30, r: 0, z: 3 } : key === 'panel' ? { x: 5, y: 10, w: 50, h: 80, r: 0, z: 1 } : { x: 8, y: { eyebrow: 8, title: 20, message: 45, chips: 62, button: 75 }[key] ?? 50, w: p === 'd' ? 40 : 80, r: 0, z: 10, fs: p === 'd' ? ({ title: 3.6, button: 1.2 }[key] ?? 1.2) : ({ title: 8, button: 4.2 }[key] ?? 4), a: 'left' };
  function paintFree(box, doc, free, picCount) {
    const card = box.querySelector('.offer-card'); if (!card) return;
    let panel = card.querySelector('.offer-free-panel'); if (!panel) { panel = doc.createElement('div'); panel.className = 'offer-free-panel'; panel.setAttribute('aria-hidden', 'true'); card.prepend(panel); }
    const pics = [...box.querySelectorAll('.offer-pic')], parts = { ...Object.fromEntries(Object.entries(freeParts).map(([k, sel]) => [k, box.querySelector(sel)])), ...Object.fromEntries(pics.map((el, i) => ['pic' + i, el])) };
    for (const [dev, p] of [['desk', 'd'], ['phone', 'p']]) {
      const lay = free?.[dev], items = lay?.items || {};
      if (lay) card.style.setProperty('--ratio-' + p, lay.ratio); else card.style.removeProperty('--ratio-' + p);
      for (const [key, el] of Object.entries(parts)) { if (!el) continue; el.dataset.free = key; const it = items[key] || freeDefault(key, p);
        for (const prop of ['x', 'y', 'w', 'h', 'r', 'z', 'fs']) { const name = '--' + p + prop; if (lay && it && it[prop] !== undefined) el.style.setProperty(name, it[prop]); else el.style.removeProperty(name); }
        if (lay && it?.a) { el.style.setProperty('--' + p + 'a', it.a); el.style.setProperty('--' + p + 'j', it.a === 'center' ? 'center' : it.a === 'right' ? 'flex-end' : 'flex-start'); } else { el.style.removeProperty('--' + p + 'a'); el.style.removeProperty('--' + p + 'j'); }
        el.toggleAttribute('data-free-' + p + 'off', !!lay && !it); }
    }
  }
  function paintOffer(s, doc, theme, extra) {
    const box = doc.getElementById('offer-banner'), style = doc.documentElement.style;
    for (const [name, key] of [['--offer-bg', 'offerBg'], ['--badge-bg', 'badgeBg'], ['--badge-ink', 'badgeText']]) s[key] ? style.setProperty(name, s[key]) : style.removeProperty(name);
    if (!box) return;
    const more = extra || root.KezetuhOfferInfo?.(s) || {};
    const show = !!(more.force || root.KezetuhOfferForce) || offerShowing(s); box.hidden = !show; doc.body?.classList.toggle('has-offer', show);
    if (!show) return;
    const body = box.querySelector('.offer-body');
    let words = box.querySelector('.offer-words'), holder = box.querySelector('.offer-pics');
    if (body && !words) { words = doc.createElement('div'); words.className = 'offer-words'; words.append(...[...body.children]); body.append(words); }
    if (body && !holder) { holder = doc.createElement('div'); holder.className = 'offer-pics'; body.append(holder); }
    /* Before the image list has loaded (the first paint), a chosen festival picture is trusted, so the banner does not flash without it. */
    const versions = root.KezetuhImageVersions, own = s.offerImage, template = s.offerFestival && s.offerFestival !== 'none' ? '/assets/festivals/' + s.offerFestival + '.webp' : '';
    const picture = own || (template && (!versions || versions[template]) ? template : ''), img = box.querySelector('.offer-media img');
    const place = !picture ? 'none' : s.offerPlace === 'beside' ? 'left' : ['left', 'right', 'top'].includes(s.offerPlace) ? s.offerPlace : 'behind', behind = place === 'behind';
    const ink = s.offerInk && s.offerInk !== 'auto' ? s.offerInk : (!own && festivalInk[s.offerFestival]) || 'light';
    const align = ['left', 'centre', 'right'].includes(s.offerAlign) ? s.offerAlign : (behind && !own && festivalAlign[s.offerFestival]) || (place === 'left' || place === 'right' ? 'left' : 'centre');
    const pics = (Array.isArray(s.offerPics) ? s.offerPics : []).filter(Boolean).slice(0, 4);
    const on = ['offer-banner', 'place-' + place, 'align-' + align, 'height-' + (s.offerHeight || 'medium')];
    if (!picture) on.push('no-picture');
    if (behind) on.push('behind', 'ink-' + (ink === 'dark' ? 'dark' : 'light'), 'valign-' + (s.offerVAlign || 'middle'), 'panel-' + (s.offerPanel === 'off' ? 'off' : 'on'));
    if (pics.length) on.push('has-pics', 'pics-' + (s.offerPicsSide || 'right'), 'pics-' + (s.offerPicsArrange || 'row'), 'pics-' + (s.offerPicsShape || 'square'), 'pics-' + (s.offerPicsSize || 'medium'), 'pics-count-' + pics.length);
    const free = s.offerFree && s.offerFree.on ? s.offerFree : null, hasD = !!(free?.desk && Object.keys(free.desk.items || {}).length), hasP = !!(free?.phone && Object.keys(free.phone.items || {}).length);
    if (hasD) on.push('free-d'); if (hasP) on.push('free-p');
    if (more.href) on.push('linked');
    const picPx = Number(s.offerPicPx) || 0;
    if (picPx) { box.style.setProperty('--pic-own', picPx + 'px'); box.style.setProperty('--pic-own-phone', Math.round(picPx * 0.67) + 'px'); } else { box.style.removeProperty('--pic-own'); box.style.removeProperty('--pic-own-phone'); }
    const boxOwn = s.offerPanelColour || Number(s.offerPanelOpacity) >= 0, base = s.offerPanelColour || (ink === 'dark' && behind ? '#fff9f0' : '#1e0c09'), alpha = Number(s.offerPanelOpacity) >= 0 ? Number(s.offerPanelOpacity) / 100 : (ink === 'dark' && behind ? 0.82 : 0.52);
    if (boxOwn) on.push('panel-own');
    const rgb = [1, 3, 5].map(i => parseInt(base.slice(i, i + 2), 16));
    box.style.setProperty('--panel-bg', 'rgba(' + rgb.join(',') + ',' + alpha + ')'); box.style.setProperty('--panel-blur', (Number(s.offerPanelBlur) >= 0 ? Number(s.offerPanelBlur) : 5) + 'px'); box.style.setProperty('--panel-radius', (Number(s.offerPanelRadius) >= 0 ? Number(s.offerPanelRadius) : 18) + 'px');
    /* First arrival: the banner keeps its place but stays clear until its pictures are in, then appears whole (no part popping in after the rest). */
    if (!box.dataset.revealed) on.push('offer-arriving');
    const cls = on.join(' '); if (box.className !== cls) box.className = cls;
    if (img) { const src = picture ? (root.KezetuhImageUrl?.(picture) || picture) : '';
      if(img.dataset.requested!==src){img.dataset.requested=src;
        if(!src){img.removeAttribute('src');img.classList.remove('is-ready');}
        else {const pending=doc.createElement('img');const ready=()=>{if(img.dataset.requested!==src)return;img.setAttribute('src',src);img.classList.add('is-ready');};pending.onload=()=>{if(pending.decode)pending.decode().then(ready,ready);else ready()};pending.onerror=()=>{if(img.dataset.requested===src)img.dataset.requested='';};pending.src=src;if(pending.complete&&pending.naturalWidth)ready();}}
      img.style.objectPosition = focusAt[s.offerFocus] || ''; }
    if (holder && holder.dataset.pics !== pics.join('|')) { holder.dataset.pics = pics.join('|'); holder.innerHTML = pics.map(src => '<span class="offer-pic"><img src="' + escape(root.KezetuhImageUrl?.(src) || src) + '" alt="" decoding="async"></span>').join(''); }
    paintFree(box, doc, free, pics.length);
    if (!box.dataset.revealed && !box.kzReveal) { const t0 = Date.now(); box.kzReveal = true;
      const check = () => { const mainOk = !img || !img.dataset.requested || img.classList.contains('is-ready'), picsOk = [...box.querySelectorAll('.offer-pic img')].every(i => i.complete);
        if ((mainOk && picsOk) || Date.now() - t0 > 1500) { box.dataset.revealed = '1'; box.classList.remove('offer-arriving'); } else root.setTimeout(check, 40); };
      check(); }
    const set = (sel, value) => { const el = box.querySelector(sel); if (el && el.innerHTML !== value) el.innerHTML = value; };
    set('.offer-eyebrow', rich(s.offerEyebrow)); set('.offer-title', rich(s.offerTitle)); set('.offer-message', rich(s.offerMessage)); set('.offer-button', btnWords(s.offerButton));
    const button = box.querySelector('.offer-button'); if (button && button.getAttribute('href') !== (more.href || '#menu')) button.setAttribute('href', more.href || '#menu');
    const chip = more.chip ?? (Number(s.offerPercent) > 0 ? Number(s.offerPercent) + '% ' + plain(s.badgeWord) + ((s.offerItems || []).length ? '' : ' Everything') : '');
    const chips = [];
    if (chip) chips.push('<span class="offer-badge">' + escape(chip) + '</span>');
    if (s.offerTo) chips.push('<span class="offer-until">Till ' + escape(shortDate(s.offerTo)) + '</span>');
    set('.offer-chips', chips.join(''));
  }
  /* Edit The Storefront, applied: changed wording is matched by what a text says (kind|original), changed looks by the same or by
     the text's box (id|name). Safe to run again whenever the page changes. */
  const storeOrig = new WeakMap(), storeSkip = '#offer-banner,script,style,noscript,.kz-span,[contenteditable],dialog#word-dialog';
  const storeKind = el => { const hit = el.closest('h1,h2,h3,h4,button,a,label,legend,summary'); if (!hit) return 'text'; return /^H\d$/.test(hit.tagName) ? 'heading' : hit.tagName === 'LABEL' || hit.tagName === 'LEGEND' ? 'label' : 'button'; };
  const storeOrigOf = node => storeOrig.get(node) ?? node.nodeValue.trim();
  function storeLookOn(el, l) {
    if (!el.hasAttribute('data-kz-look')) { el.setAttribute('data-kz-look-base', el.getAttribute('style') || ''); el.setAttribute('data-kz-look', ''); }
    const st = el.style;
    if (l.c) st.setProperty('color', l.c, 'important'); if (l.f && fonts[l.f]) st.setProperty('font-family', fonts[l.f].css, 'important'); if (l.s) st.setProperty('zoom', String(l.s / 100));
    if (l.b) st.setProperty('font-weight', '700', 'important'); if (l.i) st.setProperty('font-style', 'italic', 'important'); if (l.u) st.setProperty('text-decoration', 'underline', 'important');
    if (l.a) { st.setProperty('text-align', l.a, 'important'); st.setProperty('justify-content', l.a === 'center' ? 'center' : l.a === 'right' ? 'flex-end' : 'flex-start', 'important'); }
    if (l.x || l.y) st.setProperty('translate', (l.x || 0) + 'px ' + (l.y || 0) + 'px', 'important');
  }
  function paintStore(doc, site) {
    const words = site?.storeWords || {}, looks = site?.storeLook || {}, any = Object.keys(words).length || Object.keys(looks).length;
    for (const el of doc.querySelectorAll('[data-kz-look]')) { const base = el.getAttribute('data-kz-look-base'); if (base) el.setAttribute('style', base); else el.removeAttribute('style'); el.removeAttribute('data-kz-look'); el.removeAttribute('data-kz-look-base'); }
    if (!doc.body || (!any && !doc.body.hasAttribute('data-kz-words'))) return;
    doc.body.toggleAttribute('data-kz-words', !!any);
    const walk = doc.createTreeWalker(doc.body, 4); let node;
    while ((node = walk.nextNode())) { const text = node.nodeValue.trim(), el = node.parentElement; if (!text || !el || el.closest(storeSkip)) continue;
      let orig = storeOrig.get(node); const kind = storeKind(el);
      if (orig !== undefined && text !== orig && text !== words[kind + '|' + orig]) { storeOrig.delete(node); orig = undefined; }
      const base = orig ?? text, key = kind + '|' + base, want = words[key];
      if (want !== undefined) { storeOrig.set(node, base); if (text !== want) node.nodeValue = node.nodeValue.replace(text, want); }
      else if (orig !== undefined) { storeOrig.delete(node); if (text !== orig) node.nodeValue = node.nodeValue.replace(text, orig); }
      if (looks[key] && !el.id) storeLookOn(el, looks[key]); }
    for (const [key, l] of Object.entries(looks)) if (key.startsWith('id|')) { const el = doc.getElementById(key.slice(3)); if (el) storeLookOn(el, l); }
  }
  root.KezetuhSite = { templateDesign, paintStore, storeKind, storeOrigOf, originalFonts, festivals, festivalInk, festivalAlign, offerShowing, paintOffer, freeKeys, cleanFree, freeDefault, fields, tabs, categories, districts, districtKey, palettes, tones, fonts, styles, maxSlots, defaults, clean, merge, same, rich, plain, lines, colours, chosen, studioLook, contrast, styling, useLists, earliestDate, paint };
  if (typeof module !== 'undefined') module.exports = root.KezetuhSite;
})(typeof globalThis !== 'undefined' ? globalThis : this);
