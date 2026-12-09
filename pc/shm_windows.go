//go:build windows

package main

import (
	"fmt"
	"syscall"
	"unsafe"
)

var (
	kernel32             = syscall.NewLazyDLL("kernel32.dll")
	procOpenFileMappingW = kernel32.NewProc("OpenFileMappingW")
	procMapViewOfFile    = kernel32.NewProc("MapViewOfFile")
	procUnmapViewOfFile  = kernel32.NewProc("UnmapViewOfFile")
)

const fileMapRead = 0x0004

type shm struct {
	h    uintptr
	addr uintptr
	data []byte
}

// openShm apre la memoria condivisa creata dal gioco (non la crea).
func openShm(name string, size int) (*shm, error) {
	n, _ := syscall.UTF16PtrFromString(name)
	h, _, err := procOpenFileMappingW.Call(fileMapRead, 0, uintptr(unsafe.Pointer(n)))
	if h == 0 {
		return nil, fmt.Errorf("memoria %s non trovata: %v", name, err)
	}
	addr, _, err := procMapViewOfFile.Call(h, fileMapRead, 0, 0, uintptr(size))
	if addr == 0 {
		syscall.CloseHandle(syscall.Handle(h))
		return nil, fmt.Errorf("MapViewOfFile: %v", err)
	}
	data := unsafe.Slice((*byte)(unsafe.Pointer(addr)), size)
	return &shm{h: h, addr: addr, data: data}, nil
}

func (s *shm) close() {
	if s == nil {
		return
	}
	procUnmapViewOfFile.Call(s.addr)
	syscall.CloseHandle(syscall.Handle(s.h))
}
