'use strict';

samples.splice(12);
for (const sample of samples) {
  sample.detail = sample.detail.split(' · ')[0];
}
