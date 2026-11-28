/**
 * College Media Upload Utility
 * Handles uploading images to the 'college-media' Supabase storage bucket
 * and optionally saving public URLs into the `college_information` table.
 *
 * Folder structure inside the bucket:
 *   /colleges/{slug}/hero/main.jpg
 *   /colleges/{slug}/gallery/{index}.jpg
 */

window.CollegeMediaUpload = (function () {
  'use strict';

  var BUCKET = 'college-media';

  function getSupabaseUrl() {
    return window.__SUPABASE_URL || 'https://rlqmdylbzapyepuwncwt.supabase.co';
  }

  /**
   * Build the public URL for a file in the college-media bucket.
   * @param {string} path - e.g. "colleges/aiims-delhi/hero/main.jpg"
   * @returns {string}
   */
  function getPublicUrl(path) {
    return getSupabaseUrl() + '/storage/v1/object/public/' + BUCKET + '/' + path;
  }

  /**
   * Compress / resize an image File or Blob in-browser.
   * Returns a Promise<Blob> in JPEG format.
   */
  function compressImage(file, maxWidth, quality) {
    quality = quality || 0.82;
    return new Promise(function (resolve, reject) {
      var img = new Image();
      var objUrl = URL.createObjectURL(file);
      img.onload = function () {
        URL.revokeObjectURL(objUrl);
        var w = img.width;
        var h = img.height;

        if (w > maxWidth) {
          h = Math.round(h * (maxWidth / w));
          w = maxWidth;
        }

        var canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        var ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);

        canvas.toBlob(
          function (blob) {
            if (blob) resolve(blob);
            else reject(new Error('Canvas toBlob returned null'));
          },
          'image/jpeg',
          quality
        );
      };
      img.onerror = function () {
        URL.revokeObjectURL(objUrl);
        reject(new Error('Failed to load image for compression'));
      };
      img.src = objUrl;
    });
  }

  /**
   * Upload a hero image for a college.
   */
  async function uploadHeroImage(slug, file, opts) {
    opts = opts || {};
    var maxWidth = opts.maxWidth || 1200;
    var quality = opts.quality || 0.82;

    if (!window.supabaseClient) {
      return { publicUrl: null, error: 'Supabase client not initialised' };
    }

    try {
      var compressed = await compressImage(file, maxWidth, quality);
      var filePath = 'colleges/' + slug + '/hero/main.jpg';

      var { error: uploadError } = await window.supabaseClient.storage
        .from(BUCKET)
        .upload(filePath, compressed, {
          cacheControl: '3600',
          upsert: true,
          contentType: 'image/jpeg'
        });

      if (uploadError) {
        return { publicUrl: null, error: uploadError.message };
      }

      var publicUrl = getPublicUrl(filePath) + '?t=' + Date.now();

      if (!opts.skipDbUpdate) {
        var { error: dbError } = await window.supabaseClient
          .from('college_information')
          .update({ college_image: publicUrl })
          .eq('slug', slug);

        if (dbError) {
          console.warn('Hero image uploaded but DB update failed:', dbError);
          return { publicUrl: publicUrl, error: 'DB update failed: ' + dbError.message };
        }
      }

      if (window.collegeDataCache && window.collegeDataCache[slug]) {
        delete window.collegeDataCache[slug];
      }

      return { publicUrl: publicUrl, error: null };
    } catch (err) {
      return { publicUrl: null, error: err.message || 'Upload failed' };
    }
  }

  /**
   * Upload a gallery image for a college and append to gallery_information JSONB if requested.
   */
  async function uploadGalleryImage(slug, collegeId, file, index, opts) {
    opts = opts || {};
    var maxWidth = opts.maxWidth || 800;
    var quality = opts.quality || 0.82;

    if (!window.supabaseClient) {
      return { publicUrl: null, error: 'Supabase client not initialised' };
    }

    try {
      var compressed = await compressImage(file, maxWidth, quality);
      var filePath = 'colleges/' + slug + '/gallery/' + index + '-' + Date.now() + '.jpg';

      var { error: uploadError } = await window.supabaseClient.storage
        .from(BUCKET)
        .upload(filePath, compressed, {
          cacheControl: '3600',
          upsert: true,
          contentType: 'image/jpeg'
        });

      if (uploadError) {
        return { publicUrl: null, error: uploadError.message };
      }

      var publicUrl = getPublicUrl(filePath);

      if (!opts.skipDbUpdate && collegeId) {
        var { data: current } = await window.supabaseClient
          .from('college_information')
          .select('gallery_information')
          .eq('id', collegeId)
          .maybeSingle();

        var existingGallery = Array.isArray(current && current.gallery_information)
          ? current.gallery_information
          : [];

        var updatedGallery = existingGallery.concat([{ url: publicUrl, caption: opts.caption || '' }]);

        var { error: dbError } = await window.supabaseClient
          .from('college_information')
          .update({ gallery_information: updatedGallery })
          .eq('id', collegeId);

        if (dbError) {
          console.warn('Gallery image uploaded but DB update failed:', dbError);
          return { publicUrl: publicUrl, error: 'DB update failed: ' + dbError.message };
        }
      }

      if (window.collegeDataCache && window.collegeDataCache[slug]) {
        delete window.collegeDataCache[slug];
      }

      return { publicUrl: publicUrl, error: null };
    } catch (err) {
      return { publicUrl: null, error: err.message || 'Upload failed' };
    }
  }

  async function bulkUploadGallery(slug, collegeId, files, opts) {
    var results = [];
    for (var i = 0; i < files.length; i++) {
      var result = await uploadGalleryImage(slug, collegeId, files[i], i + 1, opts);
      results.push(result);
    }
    return results;
  }

  return {
    uploadHeroImage: uploadHeroImage,
    uploadGalleryImage: uploadGalleryImage,
    bulkUploadGallery: bulkUploadGallery,
    getPublicUrl: getPublicUrl,
    compressImage: compressImage,
    BUCKET: BUCKET
  };
})();
