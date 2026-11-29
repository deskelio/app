import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat.js';
import localizedFormat from 'dayjs/plugin/localizedFormat.js';
import 'dayjs/locale/fr.js';
import 'dayjs/locale/ko.js';
import 'dayjs/locale/it.js';
import 'dayjs/locale/de.js';
import 'dayjs/locale/ja.js';

dayjs.extend(customParseFormat);
dayjs.extend(localizedFormat);

export default dayjs;
