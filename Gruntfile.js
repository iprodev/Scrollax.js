/*jshint node:true */
module.exports = function (grunt) {
	'use strict';

	grunt.initConfig({
		pkg: grunt.file.readJSON('package.json'),

		// Lint the library source with the rules defined in .jshintrc.
		jshint: {
			gruntfile: {
				options: {
					node: true
				},
				src: ['Gruntfile.js']
			},
			src: {
				options: {
					jshintrc: true
				},
				src: ['scrollax.js']
			}
		},

		// Build the production file, keeping the license/version header.
		uglify: {
			options: {
				output: {
					comments: /@version/
				}
			},
			dist: {
				files: {
					'scrollax.min.js': ['scrollax.js']
				}
			}
		}
	});

	grunt.loadNpmTasks('grunt-contrib-jshint');
	grunt.loadNpmTasks('grunt-contrib-uglify');

	// Manifests that carry the library version.
	var manifests = ['package.json', 'bower.json'];

	// grunt bump[:patch|minor|major|x.y.z] - set the version in every manifest and the lockfile.
	grunt.registerTask('bump', 'Bump the version in every manifest.', function (type) {
		var version = type;
		var parts, index, i;

		if (!/^\d+\.\d+\.\d+$/.test(type || '')) {
			parts = grunt.file.readJSON('package.json').version.split('.').map(Number);
			index = ['major', 'minor', 'patch'].indexOf(type || 'patch');

			if (index === -1 || parts.length !== 3 || parts.some(isNaN)) {
				grunt.fail.warn('Use bump:patch, bump:minor, bump:major or bump:x.y.z on an x.y.z version.');
			}

			parts[index] += 1;
			for (i = index + 1; i < parts.length; i++) {
				parts[i] = 0;
			}
			version = parts.join('.');
		}

		manifests.forEach(function (file) {
			var source = grunt.file.read(file);
			grunt.file.write(file, source.replace(/("version"\s*:\s*")[^"]+(")/, '$1' + version + '$2'));
		});

		// Keep package-lock.json in sync, it holds the version twice
		if (grunt.file.exists('package-lock.json')) {
			var lock = grunt.file.readJSON('package-lock.json');
			lock.version = version;
			if (lock.packages && lock.packages['']) {
				lock.packages[''].version = version;
			}
			grunt.file.write('package-lock.json', JSON.stringify(lock, null, 2) + '\n');
		}

		grunt.log.ok('Version bumped to ' + version + '.');
	});

	// Update the @version and @released lines in the source header, and Scrollax.version.
	grunt.registerTask('header', 'Sync the source header with package.json.', function () {
		var pkg = grunt.file.readJSON('package.json');
		var released = new Date().toLocaleDateString('en-US', {
			year: 'numeric',
			month: 'long',
			day: 'numeric'
		});
		var source = grunt.file.read('scrollax.js')
			.replace(/(@version:\s*)\S+/, '$1' + pkg.version)
			.replace(/(@released:\s*).+/, '$1' + released)
			.replace(/(Scrollax\.version\s*=\s*')[^']*(')/, '$1' + pkg.version + '$2');

		grunt.file.write('scrollax.js', source);
		grunt.log.ok('Header updated to ' + pkg.version + ' (' + released + ').');
	});

	// grunt release[:patch|minor|major|x.y.z]
	grunt.registerTask('release', 'Bump the version and rebuild.', function (type) {
		grunt.task.run('jshint', 'bump:' + (type || 'patch'), 'header', 'uglify');
	});

	grunt.registerTask('default', ['jshint', 'uglify']);
};
