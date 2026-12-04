// يكتب data/adhkar-template.txt و data/fatwas-template.txt من js/templates.js (يُشغَّل بعد تعديل الأذكار الافتراضية)
var fs = require("fs"), path = require("path"), D = path.join(__dirname, "..");
global.window = global;
require(path.join(D, "js/adhkar-data.js"));
var T = require(path.join(D, "js/templates.js"));
fs.writeFileSync(path.join(D, "data", T.ADHKAR_FILE), T.adhkarText({}));
fs.writeFileSync(path.join(D, "data", T.FATWA_FILE), T.FATWA_TEMPLATE);
console.log("كُتب القالبان في data/");
